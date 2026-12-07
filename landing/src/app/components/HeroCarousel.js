"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import styles from "../page.module.css";

const HERO_SLIDES = [
  {
    id: "fertility",
    label: "Fertility Journey",
    headline: "Your fertility journey, with more clarity.",
    ctaLabel: "Start Your Fertility Assessment",
    href: "/fertility-assessment",
    secondaryLabel: "Explore Free Tools",
    secondaryHref: "/tools",
    image: "/hero-fertility.jpg",
    imageAlt: "Woman in warm natural light reflecting on her fertility journey",
  },
  {
    id: "pcos",
    label: "PCOS",
    headline: "Understand your PCOS. Take your next step.",
    ctaLabel: "Take PCOS Assessment",
    href: "/pcos-assessment",
    image: "/hero-pcos.png",
    imageAlt: "Calm lifestyle portrait representing PCOS clarity and hormonal health",
  },
  {
    id: "egg-freezing",
    label: "Egg Freezing",
    headline: "Plan ahead. Feel more informed.",
    ctaLabel: "Explore Egg Freezing Planner",
    href: "/tools/egg-freezing-planner",
    image: "/egg-freezing-hero.jpg",
    imageAlt: "Woman smiling warmly while considering egg freezing options",
  },
  {
    id: "cycle-tools",
    label: "Cycle Tools",
    headline: "Every cycle tells you something.",
    ctaLabel: "Explore Cycle Tools",
    href: "/tools",
    image: "/ovulation-hero.jpg",
    imageAlt: "Woman enjoying a calm morning moment while tracking her cycle",
  },
];

const AUTOPLAY_INTERVAL_MS = 7000;

export default function HeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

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

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const currentSlide = HERO_SLIDES[activeIndex];
  const slideNum = String(activeIndex + 1).padStart(2, "0");
  const totalNum = String(HERO_SLIDES.length).padStart(2, "0");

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
      <div className={styles.heroMediaStage}>
        {HERO_SLIDES.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            <Image
              key={slide.id}
              src={slide.image}
              alt={slide.imageAlt}
              fill
              sizes="100vw"
              priority={idx === 0}
              aria-hidden={!isActive}
              className={`${styles.heroSlideImg} ${isActive ? styles.heroSlideImgActive : ""}`}
            />
          );
        })}
        <div className={styles.heroScrim} aria-hidden="true" />
      </div>

      <div className={styles.heroOverlayShell}>
        <div className={styles.heroOverlayContent}>
          <div key={currentSlide.id} className={styles.heroFadeIn}>
            <h1 className={styles.heroTitle}>{currentSlide.headline}</h1>
            <div className={styles.heroActions}>
              <Link href={currentSlide.href} className={styles.btnHeroPrimary}>
                {currentSlide.ctaLabel}
              </Link>
              {currentSlide.secondaryLabel && currentSlide.secondaryHref && (
                <Link href={currentSlide.secondaryHref} className={styles.heroSecondaryLink}>
                  <span>{currentSlide.secondaryLabel}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.heroBottomControls}>
        <div className={styles.heroBottomInner}>
          <div className={styles.heroControlsGroup}>
            <div className={styles.heroDots} role="tablist" aria-label="Choose slide">
              {HERO_SLIDES.map((slide, idx) => {
                const selected = idx === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-label={`Slide ${idx + 1}: ${slide.label}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`${styles.heroDot} ${selected ? styles.heroDotActive : ""}`}
                  />
                );
              })}
            </div>
            <span className={styles.heroCounter} aria-live="polite">
              {slideNum} / {totalNum}
            </span>
            <div className={styles.heroArrowsPair}>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous slide"
                className={styles.heroCircleBtn}
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next slide"
                className={styles.heroCircleBtn}
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
