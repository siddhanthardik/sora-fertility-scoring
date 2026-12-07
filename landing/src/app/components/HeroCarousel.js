"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "../page.module.css";

const HERO_SLIDES = [
  {
    id: "fertility",
    tabLabel: "Fertility",
    headline: "Understand your fertility. Take your next step with confidence.",
    ctaLabel: "Start Fertility Assessment",
    href: "/fertility-assessment",
    image: "/hero-fertility.jpg",
    imageAlt: "Woman in warm natural light reflecting on her fertility options",
  },
  {
    id: "pcos",
    tabLabel: "PCOS",
    headline: "Your PCOS journey deserves clarity, not confusion.",
    ctaLabel: "Explore PCOS Assessment",
    href: "/pcos-assessment",
    image: "/hero-pcos.png",
    imageAlt: "Calm lifestyle portrait representing PCOS clarity and hormonal health",
  },
  {
    id: "trying-to-conceive",
    tabLabel: "Trying to Conceive",
    headline: "Every fertility journey deserves a more informed beginning.",
    ctaLabel: "Explore Fertility Journey",
    href: "/my-journey",
    image: "/ovulation-hero.jpg",
    imageAlt: "Woman enjoying a calm morning moment while planning to conceive",
  },
  {
    id: "egg-freezing",
    tabLabel: "Egg Freezing",
    headline: "Your future. Your timeline. Your fertility choices.",
    ctaLabel: "Explore Egg Freezing",
    href: "/tools/egg-freezing-planner",
    image: "/egg-freezing-hero.jpg",
    imageAlt: "Woman smiling warmly while considering future egg freezing choices",
  },
];

const AUTOPLAY_INTERVAL_MS = 6000;

export default function HeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setPrefersReducedMotion(mq.matches);
    updateMotion();
    mq.addEventListener?.("change", updateMotion);
    return () => mq.removeEventListener?.("change", updateMotion);
  }, []);

  useEffect(() => {
    if (isPaused || prefersReducedMotion) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, AUTOPLAY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isPaused, prefersReducedMotion]);

  const selectSlide = (idx) => {
    setActiveIndex(idx);
  };

  const handleTabKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % HERO_SLIDES.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + HERO_SLIDES.length) % HERO_SLIDES.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = HERO_SLIDES.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveIndex(nextIdx);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const currentSlide = HERO_SLIDES[activeIndex];

  return (
    <section
      className={styles.heroSection}
      aria-roledescription="carousel"
      aria-label="SORA Fertility highlights"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setIsPaused(false);
        }
      }}
    >
      <div className={styles.heroCarouselShell}>
        <div
          id={`hero-panel-${currentSlide.id}`}
          role="tabpanel"
          aria-labelledby={`hero-tab-${currentSlide.id}`}
          className={styles.heroInner}
        >
          <div key={currentSlide.id} className={`${styles.heroContent} ${styles.heroFadeIn}`}>
            <h1 className={styles.heroTitle}>{currentSlide.headline}</h1>
            <div className={styles.heroActions}>
              <Link href={currentSlide.href} className={styles.btnPrimary}>
                {currentSlide.ctaLabel}
              </Link>
            </div>
          </div>

          <div className={styles.heroVisual}>
            <div className={styles.heroImageFrame}>
              {HERO_SLIDES.map((slide, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <Image
                    key={slide.id}
                    src={slide.image}
                    alt={slide.imageAlt}
                    fill
                    sizes="(max-width: 959px) 100vw, 560px"
                    priority={idx === 0}
                    aria-hidden={!isActive}
                    className={`${styles.heroSlideImg} ${isActive ? styles.heroSlideImgActive : ""}`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className={styles.heroTabsRow} role="tablist" aria-label="Hero topics">
          {HERO_SLIDES.map((slide, idx) => {
            const selected = idx === activeIndex;
            return (
              <button
                key={slide.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`hero-tab-${slide.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`hero-panel-${slide.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectSlide(idx)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`${styles.heroTab} ${selected ? styles.heroTabActive : ""}`}
              >
                <span className={styles.heroTabIndex}>0{idx + 1}</span>
                <span>{slide.tabLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
