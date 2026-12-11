import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeMarkdownUrlTransform } from "@/lib/commerce/format";
import styles from "../products.module.css";

const safeUrlTransform = safeMarkdownUrlTransform;
export { safeUrlTransform };

export default function ProductDescriptionMarkdown({ content, compact = false }) {
  const text = String(content || "").trim();
  if (!text) return null;

  return (
    <div className={`${styles.markdownBody} ${compact ? styles.markdownCompact : ""}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeUrlTransform}
        components={{
          h1: ({ children, ...props }) => <h2 {...props}>{children}</h2>,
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
