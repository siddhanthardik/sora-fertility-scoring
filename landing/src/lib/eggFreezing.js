/**
 * Evaluates inputs from the Egg Freezing Planner and maps them to a neutral
 * educational planning summary. This is an educational planning aid, not a
 * medical assessment, clinical prognosis, or personalised medical recommendation.
 */
export function evaluateEggFreezingPlan({
  age,
  timeline = "2–5 years",
  amh = "",
  pcos = "no",
  earlyMenopause = "no",
  surgery = "no",
} = {}) {
  const numericAge = Number(age) || 32;
  let baseLevel = 0;

  if (numericAge < 30) baseLevel = 0;
  else if (numericAge <= 34) baseLevel = 1;
  else if (numericAge <= 37) baseLevel = 2;
  else if (numericAge <= 40) baseLevel = 3;
  else baseLevel = 4;

  if (surgery === "yes" || earlyMenopause === "yes") {
    baseLevel = Math.max(baseLevel, 4);
  } else if (amh && parseFloat(amh) < 1.0) {
    baseLevel = Math.max(baseLevel, 3);
  } else if (pcos === "yes") {
    baseLevel = Math.max(baseLevel, 2);
  }

  const parsedAmh = amh !== "" && amh !== null && amh !== undefined ? parseFloat(amh) : null;
  const amhNote =
    parsedAmh !== null && Number.isFinite(parsedAmh)
      ? ` You noted an AMH value of ${parsedAmh} ng/mL; AMH and antral follicle count help clinicians assess expected response to ovarian stimulation, but an isolated AMH value cannot independently establish natural fertility or guarantee future pregnancy.`
      : "";

  const categories = [
    {
      name: "Early Exploration Notes",
      tag: "Educational Summary",
      desc: `At age ${numericAge} with a ${timeline || "flexible"} horizon, this educational summary can help you learn how egg freezing works and what ovarian reserve tests (such as AMH in ng/mL and antral follicle count) measure—without urgency or pressure.${amhNote}`,
    },
    {
      name: "General Planning Notes",
      tag: "Educational Summary",
      desc: `At age ${numericAge} with a ${timeline || "flexible"} family-building horizon, an educational consultation can help you understand how age, AMH (ng/mL), and antral follicle count relate to expected ovarian stimulation response. These tests do not independently predict natural fertility or guarantee future pregnancy.${amhNote}`,
    },
    {
      name: "Specialist Context Notes",
      tag: "Educational Summary",
      desc: `Age, personal timelines, and factors such as PCOS shape how a fertility specialist evaluates ovarian reserve and stimulation planning—without serving as a diagnosis or prognosis. Discussing AMH (ng/mL) and ultrasound findings together provides clearer individual context.${amhNote}`,
    },
    {
      name: "Consultation Preparation Notes",
      tag: "Educational Summary",
      desc: `Reviewing your age, timeline, and ovarian reserve context with a fertility specialist can help clarify expected response to ovarian stimulation and practical options. Ovarian reserve markers (such as AMH in ng/mL and antral follicle count) do not independently predict natural fertility or guarantee future outcomes.${amhNote}`,
    },
    {
      name: "Individualised Specialist Discussion",
      tag: "Consultation Guide",
      desc: `Factors such as prior ovarian surgery, cancer treatment, family history of early menopause, or age over 40 are best discussed calmly and directly with a fertility specialist so your individual medical history and options can be reviewed together.${amhNote}`,
    },
  ];

  const category = categories[baseLevel];

  return {
    age: numericAge,
    timeline: timeline || "Not specified",
    category: category.name,
    tag: category.tag,
    categoryDesc: category.desc,
    amh,
    pcos,
    earlyMenopause,
    surgery,
  };
}
