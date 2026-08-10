#!/usr/bin/env python3
"""
遍歷《點石齋畫報》四份 BSB IIIF 清單，逐頁抓取 hOCR 存本地。

斷點續傳：本地已存在且非空的 .hocr 文件直接跳過。
限速：單線程、固定請求間隔，不對 BSB 的公共服務並發施壓。
抓取順序：四個對象輪詢（round-robin），每個對象內部頁碼隨機打亂——
    這樣即使中途停下，已抓到的部分也是跨四冊的分層隨機樣本，可以直接拿去做基線評測。

用法：
    python3 scripts/fetch_bsb.py                  # 全量抓取，可重複執行（跳過已完成）
    python3 scripts/fetch_bsb.py --max-pages 40    # 只抓 40 頁就停（用於快速驗證或搶樣本）
    python3 scripts/fetch_bsb.py --objects bsb00075647   # 只抓指定對象
"""
import argparse
import json
import logging
import random
import time
from pathlib import Path

import requests

OBJECT_IDS = ["bsb00075644", "bsb00075645", "bsb00075646", "bsb00075647"]
MANIFEST_URL = "https://api.digitale-sammlungen.de/iiif/presentation/v2/{obj}/manifest"
OCR_URL = "https://api.digitale-sammlungen.de/ocr/{obj}/{page}"

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
RAW_DIR = DATA_DIR / "raw"
MANIFEST_DIR = DATA_DIR / "manifests"
STATUS_PATH = RAW_DIR / "_status.json"
FAILED_LOG = RAW_DIR / "_failed.log"

REQUEST_INTERVAL_SEC = 0.75
MAX_RETRIES = 3
RETRY_BACKOFF_BASE = 2.0
TIMEOUT = 30
STATUS_FLUSH_EVERY = 5

logger = logging.getLogger("fetch_bsb")


def setup_logging():
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    logger.setLevel(logging.INFO)
    fmt = logging.Formatter("%(asctime)s %(levelname)s %(message)s")
    fh = logging.FileHandler(RAW_DIR / "fetch.log", encoding="utf-8")
    fh.setFormatter(fmt)
    sh = logging.StreamHandler()
    sh.setFormatter(fmt)
    logger.addHandler(fh)
    logger.addHandler(sh)


def get_page_count(session: requests.Session, obj: str) -> int:
    MANIFEST_DIR.mkdir(parents=True, exist_ok=True)
    cache_path = MANIFEST_DIR / f"{obj}.json"
    if cache_path.exists():
        manifest = json.loads(cache_path.read_text(encoding="utf-8"))
    else:
        resp = session.get(MANIFEST_URL.format(obj=obj), timeout=TIMEOUT)
        resp.raise_for_status()
        manifest = resp.json()
        cache_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        logger.info(f"{obj}: manifest 已快取 -> {cache_path.name}")
    canvases = manifest.get("sequences", [{}])[0].get("canvases", [])
    return len(canvases)


def fetch_one_page(session: requests.Session, obj: str, page: int) -> bool:
    out_path = RAW_DIR / obj / f"{page:04d}.hocr"
    if out_path.exists() and out_path.stat().st_size > 0:
        return True

    out_path.parent.mkdir(parents=True, exist_ok=True)
    url = OCR_URL.format(obj=obj, page=page)

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            resp = session.get(url, timeout=TIMEOUT)
            if resp.status_code == 200 and resp.content:
                out_path.write_bytes(resp.content)
                return True
            logger.warning(f"{obj} page {page}: HTTP {resp.status_code} (attempt {attempt}/{MAX_RETRIES})")
        except requests.RequestException as e:
            logger.warning(f"{obj} page {page}: {e} (attempt {attempt}/{MAX_RETRIES})")
        if attempt < MAX_RETRIES:
            time.sleep(RETRY_BACKOFF_BASE ** attempt)

    with FAILED_LOG.open("a", encoding="utf-8") as f:
        f.write(f"{obj}\t{page}\n")
    logger.error(f"{obj} page {page}: 放棄，已記入 {FAILED_LOG.name}")
    return False


def write_status(counts: dict):
    STATUS_PATH.write_text(json.dumps(counts, ensure_ascii=False, indent=2), encoding="utf-8")


def build_queue(session: requests.Session, objects: list) -> tuple:
    """為每個對象建立打亂順序、跳過已完成頁的待抓隊列；回傳 (queues, totals)。"""
    queues = {}
    totals = {}
    for obj in objects:
        total = get_page_count(session, obj)
        totals[obj] = total
        existing = {
            int(p.stem) for p in (RAW_DIR / obj).glob("*.hocr") if p.stat().st_size > 0
        } if (RAW_DIR / obj).exists() else set()
        pending = [p for p in range(1, total + 1) if p not in existing]
        random.shuffle(pending)
        queues[obj] = pending
        logger.info(f"{obj}: 共 {total} 頁，已完成 {len(existing)}，待抓 {len(pending)}")
    return queues, totals


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--objects", nargs="+", default=OBJECT_IDS, help="限定抓取的 BSB 對象 ID")
    parser.add_argument("--max-pages", type=int, default=None, help="本次執行最多抓取的頁數（跨所有對象累計）")
    args = parser.parse_args()

    setup_logging()
    logger.info(f"啟動抓取：objects={args.objects} max_pages={args.max_pages}")

    session = requests.Session()
    session.headers.update({"User-Agent": "dianshizhai-research-project/0.1 (academic, non-commercial)"})

    queues, totals = build_queue(session, args.objects)
    counts = {
        obj: {
            "total": totals[obj],
            "done": totals[obj] - len(queues[obj]),
            "failed": 0,
        }
        for obj in args.objects
    }
    write_status(counts)

    fetched_this_run = 0
    round_robin = [obj for obj in args.objects if queues[obj]]

    while round_robin:
        for obj in list(round_robin):
            if args.max_pages is not None and fetched_this_run >= args.max_pages:
                round_robin = []
                break
            if not queues[obj]:
                round_robin.remove(obj)
                continue

            page = queues[obj].pop()
            ok = fetch_one_page(session, obj, page)
            fetched_this_run += 1
            if ok:
                counts[obj]["done"] += 1
            else:
                counts[obj]["failed"] += 1

            if fetched_this_run % STATUS_FLUSH_EVERY == 0:
                write_status(counts)
                logger.info(
                    "進度 "
                    + ", ".join(f"{o}: {counts[o]['done']}/{counts[o]['total']}" for o in args.objects)
                )
            time.sleep(REQUEST_INTERVAL_SEC)

    write_status(counts)
    logger.info(
        "本次執行結束。累計 "
        + ", ".join(f"{o}: {counts[o]['done']}/{counts[o]['total']} (失敗 {counts[o]['failed']})" for o in args.objects)
    )


if __name__ == "__main__":
    main()
