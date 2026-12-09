"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import styles from "../products.module.css";

export default function ProductFaqAccordion({ faqs = [] }) {
  const [openIndices, setOpenIndices] = useState(() => new Set([0]));

  if (!Array.isArray(faqs) || faqs.length === 0) return null;

  const toggleIndex = (idx) => {
    setOpenIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  return (
    <section className={styles.faqCard} aria-label="Product Frequently Asked Questions">
      <h2 className={styles.leftSectionTitle}>Frequently Asked Questions</h2>
      <div className={styles.faqList}>
        {faqs.map((faq, idx) => {
          const isOpen = openIndices.has(idx);
          const panelId = `product-faq-panel-${idx}`;
          const triggerId = `product-faq-trigger-${idx}`;
          return (
            <div key={`${faq.question}-${idx}`} className={styles.faqItem}>
              <button
                id={triggerId}
                type="button"
                className={styles.faqTrigger}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleIndex(idx)}
              >
                <span className={styles.faqQuestionText}>{faq.question}</span>
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className={`${styles.faqChevron} ${isOpen ? styles.faqChevronOpen : ""}`}
                />
              </button>
              {isOpen && (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  className={styles.faqAnswer}
                >
                  {faq.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
