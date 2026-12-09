import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import styles from "../products.module.css";

function safeUrlTransform(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  if (raw.startsWith("/") || raw.startsWith("#")) return raw;
  try {
    const parsed = new URL(raw);
    if (["https:", "http:", "mailto:"].includes(parsed.protocol)) {
      return raw;
    }
  } catch {
    return "";
  }
  return "";
}

export default function ProductDescriptionMarkdown({ content, compact = false }) {
  const text = String(content || "").trim();
  if (!text) return null;

  return (
    <div className={`${styles.markdownBody} ${compact ? styles.markdownCompact : ""}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeUrlTransform}
        components={{
          a: ({ href, children, ...props }) => {
            const safeHref = safeUrlTransform(href);
            if (!safeHref) return <span>{children}</span>;
            const isExternal = /^https?:\/\//i.test(safeHref);
            return (
              <a
                href={safeHref}
                {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                {...props}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
