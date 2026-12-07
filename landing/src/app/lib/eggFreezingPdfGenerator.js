import PDFDocument from 'pdfkit';

export async function generateEggFreezingPDF(results, options = {}) {
  const { clinicName = "SORA Fertility Network" } = options;

  return new Promise(async (resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const buffers = [];

      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      async function fetchImageBuffer(url) {
        try {
          const res = await fetch(url);
          if (!res.ok) return null;
          const arrayBuffer = await res.arrayBuffer();
          return Buffer.from(arrayBuffer);
        } catch {
          return null;
        }
      }

      const colors = {
        primary: '#b85d6f',
        secondary: '#242124',
        background: '#faf7f2',
        textDark: '#333333',
        textLight: '#5c5658',
      };

      const renderFooter = (pageNumber) => {
        const bottom = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;
        doc.fontSize(10).fillColor(colors.textLight).text(
          `Page ${pageNumber} • ${clinicName}`,
          50,
          doc.page.height - 40,
          { align: 'center', width: doc.page.width - 100 }
        );
        doc.page.margins.bottom = bottom;
      };

      // -------------------------------------------------------------
      // PAGE 1: Educational Planning Summary & Process Overview
      // -------------------------------------------------------------
      doc.rect(0, 0, doc.page.width, 130).fill(colors.background);
      if (clinicName === "SORA Fertility Network") {
        try {
          const soraLogoBuffer = await fetchImageBuffer("https://sora-fertility-scoring.vercel.app/sora-logo.png");
          if (soraLogoBuffer) {
            doc.image(soraLogoBuffer, (doc.page.width - 160) / 2, 20, { width: 160 });
          } else {
            doc.fillColor(colors.primary).fontSize(26).text(clinicName, 50, 36, { align: 'center', width: doc.page.width - 100 });
          }
        } catch {
          doc.fillColor(colors.primary).fontSize(26).text(clinicName, 50, 36, { align: 'center', width: doc.page.width - 100 });
        }
      } else {
        doc.fillColor(colors.primary).fontSize(26).text(clinicName, 50, 36, { align: 'center', width: doc.page.width - 100 });
      }
      doc.fontSize(13).fillColor(colors.secondary).text('Egg Freezing Planner — Educational Summary', 50, 82, { align: 'center', width: doc.page.width - 100 });

      let startY = 160;
      const boxWidth = (doc.page.width - 120) / 2;
      const x2 = 50 + boxWidth + 20;

      doc.roundedRect(50, startY, boxWidth, 76, 8).fillOpacity(0.05).fill(colors.textLight);
      doc.fillOpacity(1);
      doc.fontSize(11).fillColor(colors.textLight).text('Age Entered', 70, startY + 18);
      doc.fontSize(18).fillColor(colors.secondary).text(`${results.age} years`, 70, startY + 42);

      doc.roundedRect(x2, startY, boxWidth, 76, 8).fillOpacity(0.05).fill(colors.textLight);
      doc.fillOpacity(1);
      doc.fontSize(11).fillColor(colors.textLight).text('Family-Building Horizon', x2 + 20, startY + 18);
      doc.fontSize(15).fillColor(colors.textDark).text(
        results.timeline === 'Not specified' ? 'Undecided' : String(results.timeline),
        x2 + 20,
        startY + 42,
        { width: boxWidth - 40 }
      );

      startY = 254;
      doc.roundedRect(50, startY, doc.page.width - 100, 126, 8).fillOpacity(0.06).fill(colors.primary);
      doc.fillOpacity(1);
      doc.fontSize(10).fillColor(colors.primary).text(`Educational Planning Summary · ${results.tag || 'Educational Summary'}`, 70, startY + 16);
      doc.fontSize(19).fillColor(colors.secondary).text(results.category, 70, startY + 34, { width: doc.page.width - 140 });
      doc.fontSize(10.5).fillColor(colors.textDark).text(results.categoryDesc, 70, startY + 62, { width: doc.page.width - 140, lineGap: 2 });

      startY = 408;
      doc.fontSize(16).fillColor(colors.secondary).text('Typical Egg Freezing Process', 50, startY);

      const steps = [
        { title: '1. Consultation & Baseline Assessment', desc: 'Review medical history, AMH (ng/mL), and antral follicle count (AFC) with a specialist.' },
        { title: '2. Ovarian Stimulation', desc: 'Daily hormone injections over roughly 8–14 days to help multiple follicles mature.' },
        { title: '3. Clinic Monitoring', desc: 'Ultrasound scans and blood tests track follicle development and adjust dosing.' },
        { title: '4. Egg Retrieval', desc: 'A minor day procedure under sedation collects fluid from mature follicles.' },
        { title: '5. Vitrification & Storage', desc: 'Mature eggs are rapidly cooled and stored in liquid nitrogen for potential future use.' },
      ];

      let tY = startY + 28;
      steps.forEach((step) => {
        doc.circle(60, tY + 6, 3.5).fillOpacity(1).fill(colors.primary);
        doc.fontSize(12).fillColor(colors.secondary).text(step.title, 76, tY);
        doc.fontSize(10.5).fillColor(colors.textLight).text(step.desc, 76, tY + 15, { width: doc.page.width - 126 });
        tY += 46;
      });

      renderFooter(1);

      // -------------------------------------------------------------
      // PAGE 2: Ovarian Reserve Context, Cost Checklist & Questions
      // -------------------------------------------------------------
      doc.addPage();

      let p2Y = 50;

      doc.fontSize(16).fillColor(colors.secondary).text('Understanding Ovarian Reserve & Egg Numbers', 50, p2Y);
      p2Y += 24;
      doc.fontSize(10.5).fillColor(colors.textDark).text(
        'Ovarian reserve tests—such as AMH (ng/mL) and antral follicle count (AFC)—help fertility specialists estimate how your ovaries may respond to stimulation medication. They cannot independently establish natural fertility, measure egg quality, or guarantee future pregnancy. There is no universal target number of frozen eggs; any goal depends on age at freezing, ovarian reserve, individual medical history, and family-building aims.',
        50,
        p2Y,
        { width: doc.page.width - 100, lineGap: 3 }
      );
      p2Y += 86;

      doc.fontSize(16).fillColor(colors.secondary).text('Cost & Practical Planning Checklist', 50, p2Y);
      p2Y += 22;
      doc.fontSize(10.5).fillColor(colors.textLight).text(
        'Clinic fees vary widely by location and protocol. Ask clinics for an itemised written fee schedule covering:',
        50,
        p2Y,
        { width: doc.page.width - 100 }
      );
      p2Y += 22;

      const costItems = [
        'Initial specialist consultation, blood tests (including AMH), and baseline ultrasound',
        'Ovarian stimulation and trigger medications (often billed separately)',
        'Monitoring scans, bloodwork, egg retrieval procedure, anaesthesia, and vitrification',
        'Ongoing annual storage fees and written consent renewal terms',
        'Future thawing, ICSI fertilisation, embryo culture, and embryo transfer fees',
      ];

      costItems.forEach((item) => {
        doc.circle(60, p2Y + 5, 2.5).fillOpacity(1).fill(colors.primary);
        doc.fontSize(10.5).fillColor(colors.textDark).text(item, 72, p2Y, { width: doc.page.width - 122 });
        p2Y += 22;
      });

      p2Y += 18;
      doc.fontSize(16).fillColor(colors.secondary).text('Questions to Ask a Fertility Specialist', 50, p2Y);
      p2Y += 24;

      const qs = [
        'What ovarian reserve tests do you recommend, and how should I interpret them alongside my age?',
        'Based on my clinical history, what range of response might be expected from one stimulation cycle?',
        'What are your clinic\'s egg survival rates after vitrification and warming?',
        'Which items are included in your quoted cycle fee, and what are the annual storage terms?',
        'What are the physical risks (such as OHSS) and realistic limitations to keep in mind?',
      ];

      qs.forEach((q) => {
        doc.circle(60, p2Y + 5, 2.5).fillOpacity(1).fill(colors.textLight);
        doc.fontSize(10.5).fillColor(colors.textDark).text(q, 72, p2Y, { width: doc.page.width - 122 });
        p2Y += 24;
      });

      const oldBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;

      const dY = doc.page.height - 120;
      doc.rect(0, dY, doc.page.width, 120).fill(colors.background);
      doc.fontSize(11).fillColor(colors.secondary).text('Educational Planning Notice', 50, dY + 24, { align: 'center', width: doc.page.width - 100 });
      doc.fontSize(9.5).fillColor(colors.textLight).text(
        'This SORA Egg Freezing Planner summary is an educational planning aid, not a medical assessment, clinical prognosis, or personalised medical recommendation. Decisions regarding fertility preservation should always be made with a qualified fertility specialist.',
        65,
        dY + 46,
        { align: 'center', width: doc.page.width - 130 }
      );

      doc.page.margins.bottom = oldBottom;
      renderFooter(2);

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
