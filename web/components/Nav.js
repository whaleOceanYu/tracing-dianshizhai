import Link from "next/link";
import { useRouter } from "next/router";

const ITEMS = [
  { href: "/", label: "搜索首頁" },
  { href: "/help", label: "使用說明" },
  { href: "/shenbao", label: "《申報》對讀" },
  { href: "/research", label: "研究資料庫" },
];

export default function Nav() {
  const router = useRouter();
  return (
    <nav className="site-nav">
      <div className="site-nav-inner">
        {ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`site-nav-link ${router.pathname === item.href ? "active" : ""}`}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
