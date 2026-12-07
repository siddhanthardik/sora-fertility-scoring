"use client";
import React, { useRef } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import Link from 'next/link';
import { Download } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import PremiumReportTemplate from '../components/PremiumReportTemplate';

export default function SampleReportPage() {
  const printRef = useRef();

  const handleDownloadPdf = async () => {
    const element = printRef.current;
    if (!element) return;

    const pages = document.querySelectorAll('.report-page');
    if (pages.length === 0) return;

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'px',
      format: [794, 1123]
    });

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const canvas = await html2canvas(page, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      if (i > 0) {
        pdf.addPage();
      }
      
      pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
    }

    pdf.save(`Sora_Premium_Report_Sample.pdf`);
  };

  const mockResults = {
    category: "high",
    detailedMeaning: "Based on the comprehensive analysis of your inputs, your fertility profile presents significant clinical flags that warrant immediate professional evaluation. This does not mean you cannot conceive, but it indicates the presence of factors that are statistically associated with a higher degree of reproductive difficulty.",
    recommendation: "Immediate consultation with a reproductive endocrinologist or fertility specialist.",
    redCount: 3,
    amberCount: 2,
    urgency: "Immediate",
    triggers: [
      "Age > 38 combined with absent/irregular cycles",
      "History of severe pelvic pain or diagnosed endometriosis",
      "Prior pelvic surgery affecting reproductive organs"
    ],
    flaggedFactors: [
      { key: "age", title: "Advanced Maternal Age", level: "red", label: "Age > 38", detail: "Egg quality and quantity naturally decline with age. At 39, the statistical probability of natural conception per cycle is reduced." },
      { key: "cycleReg", title: "Irregular Menstrual Cycles", level: "red", label: "Irregular/Absent", detail: "Irregular cycles often indicate ovulation dysfunction (anovulation or oligoovulation)." },
      { key: "endo", title: "Endometriosis Risk", level: "red", label: "Severe Pelvic Pain", detail: "Severe pelvic pain can be indicative of endometriosis, which can cause anatomical distortions or inflammation." },
      { key: "bmi", title: "BMI Consideration", level: "amber", label: "BMI 32", detail: "A BMI over 30 can affect hormonal balance and negatively impact ovulation." },
      { key: "thyroid", title: "Thyroid Condition", level: "amber", label: "Diagnosed Hypothyroidism", detail: "Unmanaged thyroid conditions can increase the risk of miscarriage and affect regular ovulation." }
    ],
    ovarianReserve: { reserve: "low" }
  };

  const mockFormData = {
    age: "39",
    bmi: "32",
    tryingStatus: "active",
    partnerSperm: "no"
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--color-ivory, #faf7f2)' }}>
      <Navbar />
      <main style={{ flex: 1, width: '100%', maxWidth: '880px', margin: '0 auto', padding: '40px 20px 72px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: '#7d7678', marginBottom: '6px' }}>
              <Link href="/fertility-assessment" style={{ color: '#7d7678', textDecoration: 'none' }}>Fertility Assessment</Link> / Sample Report
            </div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.75rem, 3.5vw, 2.25rem)', fontWeight: 500, color: '#242124', margin: '0 0 6px 0' }}>
              Sample Fertility Report
            </h1>
            <p style={{ color: '#5c5658', margin: 0, fontSize: '0.95rem' }}>
              Illustrative clinical summary preview with dynamic pagination and PDF export.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadPdf}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '11px 20px', backgroundColor: '#b85d6f', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '0.92rem' }}
          >
            <Download size={16} aria-hidden="true" />
            Download PDF Sample
          </button>
        </div>

        <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid #e6ddd3', background: '#ffffff', padding: '16px' }}>
          <div ref={printRef} style={{ width: 'fit-content', margin: '0 auto' }}>
            <PremiumReportTemplate
              results={mockResults}
              formData={mockFormData}
              leadName="Jane Doe"
              reportSettings={{ whiteLabel: false }}
            />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
