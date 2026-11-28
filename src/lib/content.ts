import raw from "@/data/content.json";
import creativeRaw from "@/data/creative.json";
export type Chapter = { name: string; en: string; icon: string };
export type Slide = { type: string; notes?: string; [k: string]: any };
export type Session = {
  num: number;
  chapter: number;
  title: string;
  en: string;
  icon: string;
  cover: string;
  slides: Slide[];
};
export const CREATOR = "Eng. Zyad Elbehiry";
export const COURSE = "البرمجة والذكاء الاصطناعي — الصف الثاني الثانوي";
export const CHAPTERS = raw.chapters as unknown as Record<string, Chapter>;

type Creative = { cover: string; scenes: any[]; sparks: any[]; story: any };
const CREATIVE = creativeRaw as unknown as Record<string, Creative>;

/** Merge the creative layer (scenes / sparks / story) into the base slide list.
 *  pos = "after:<type>" | "before:<type>" (first occurrence of that base slide type). */
function merge(base: Slide[], c?: Creative): Slide[] {
  if (!c) return base;
  const out: Slide[] = base.map((s) => ({ ...s }));
  const ins: { idx: number; slide: Slide; order: number }[] = [];
  const find = (pos: string) => {
    const [where, type] = pos.split(":");
    const k = base.findIndex((s) => s.type === type);
    if (k < 0) return { idx: Math.floor(base.length / 2), where: "after" };
    return { idx: k, where };
  };
  let order = 0;
  const add = (pos: string, slide: Slide) => {
    const { idx, where } = find(pos);
    ins.push({
      idx: where === "before" ? idx : idx + 1,
      slide,
      order: order++,
    });
  };
  c.scenes.forEach((sc, i) =>
    add(sc.pos, {
      type: "scene",
      n: i + 1,
      ...sc,
      notes: `مشهد: اعرض الصورة واسأل «إيه اللي هيحصل؟». خلّي الطلبة يخمّنوا قبل ما تدوس للإجابة. ${sc.reveal.replace(/<[^>]+>/g, "")}`,
    }),
  );
  if (c.story)
    add(c.story.pos, {
      type: "story",
      ...c.story,
      notes: "حكاية الدرس بالمصري — احكيها بصوتك قبل التفاصيل.",
    });
  c.sparks.forEach((sp, i) =>
    add(sp.pos, {
      type: "spark",
      n: i + 1,
      ...sp,
      notes: `سؤال مفاجئ: ${sp.q} — ${sp.reveal.replace(/<[^>]+>/g, "")}`,
    }),
  );
  // insert from the back so indices stay valid; stable for equal idx by original order
  ins.sort((a, b) => b.idx - a.idx || b.order - a.order);
  for (const x of ins) out.splice(x.idx, 0, x.slide);
  return out;
}

export const SESSIONS: Session[] = (
  raw.sessions as unknown as Omit<Session, "cover">[]
)
  .map((s) => {
    const c = CREATIVE[String(s.num)];
    return { ...s, cover: c?.cover ?? "", slides: merge(s.slides, c) };
  })
  .sort((a, b) => a.num - b.num);
export const getSession = (num: number) => SESSIONS.find((s) => s.num === num);
/** total slides including title + end slides */
export const slideCount = (s: Session) => s.slides.length + 2;
export const ONLINE_WINDOW_MS = 90_000;
export const two = (n: number) => String(n).padStart(2, "0");
