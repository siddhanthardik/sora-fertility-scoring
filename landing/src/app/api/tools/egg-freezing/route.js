import { NextResponse } from "next/server";
import { generateEggFreezingPDF } from "../../../lib/eggFreezingPdfGenerator";
import { sendTransactionalEmail } from "../../../../lib/email/resend";

export async function POST(req) {
  try {
    const { results, email, options } = await req.json();

    if (!results) {
      return NextResponse.json({ error: "Missing planner results" }, { status: 400 });
    }

    const pdfBuffer = await generateEggFreezingPDF(results, options || {});

    if (email) {
      const delivery = await sendTransactionalEmail({
        to: email,
        subject: "Your SORA Egg Freezing Planner Educational Summary",
        context: "egg_freezing_pdf",
        html: "<p>Hi there,</p><p>Attached is your educational planning summary from the SORA Egg Freezing Planner.</p><p>This guide includes the inputs you entered, an overview of the egg freezing process, a cost-planning checklist, and questions to bring to a fertility specialist. It is an educational planning aid, not a medical assessment, clinical prognosis, or personalised medical recommendation.</p><p>Warmly,<br/>The SORA Team</p>",
        attachments: [
          {
            filename: "SORA_Egg_Freezing_Planner.pdf",
            content: pdfBuffer,
          },
        ],
      });

      if (!delivery.sent) {
        const status =
          delivery.reason === "invalid_recipient"
            ? 400
            : delivery.reason === "resend_not_configured" || delivery.reason === "invalid_from_email"
              ? 503
              : 502;
        return NextResponse.json(
          { error: "Unable to deliver email right now. You can download the PDF directly instead." },
          { status }
        );
      }

      return NextResponse.json({ success: true, messageId: delivery.messageId, message: "Email sent successfully" });
    }

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="SORA_Egg_Freezing_Planner.pdf"',
      },
    });
  } catch (error) {
    console.error("Egg Freezing PDF Generation Error:", error?.message || "unknown_error");
    return NextResponse.json({ error: "Failed to process request" }, { status: 500 });
  }
}
