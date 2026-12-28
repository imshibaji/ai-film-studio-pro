import { Language } from "../types/studio";

export interface TranslationSet {
  appTagline: string;
  desktopReady: string;
  browserPreview: string;
  navProjects: string;
  navAudience: string;
  navStory: string;
  navAd: string;
  navCartoon: string;
  navEditor: string;
  navApi: string;
  navCost: string;
  navSettings: string;
  navProjectsDesc: string;
  navAudienceDesc: string;
  navStoryDesc: string;
  navAdDesc: string;
  navCartoonDesc: string;
  navEditorDesc: string;
  navApiDesc: string;
  navCostDesc: string;
  navSettingsDesc: string;
  localActive: string;
  paidActive: string;
  save: string;
  saved: string;
  generate: string;
  exportScript: string;
  printPdf: string;
  freeLocalBadge: string;
  optionalPaidBadge: string;
  audienceTitle: string;
  audienceSubtitle: string;
  storyTitle: string;
  storySubtitle: string;
  adTitle: string;
  adSubtitle: string;
  cartoonTitle: string;
  cartoonSubtitle: string;
  editorTitle: string;
  editorSubtitle: string;
  apiTitle: string;
  apiSubtitle: string;
  costTitle: string;
  costSubtitle: string;
}

export const TRANSLATIONS: Record<Language, TranslationSet> = {
  en: {
    appTagline: "Hybrid Local-First & Cloud AI Production Suite",
    desktopReady: "Tauri v2 Native",
    browserPreview: "Web Preview",
    navProjects: "Project",
    navAudience: "Film Concept",
    navStory: "Story Studio",
    navAd: "Image Generation",
    navCartoon: "Book Publishers",
    navEditor: "Video Editor",
    navApi: "API Hub",
    navCost: "Cost Tracker",
    navSettings: "Settings",
    navProjectsDesc: "Create, open & drop folders",
    navAudienceDesc: "Story, duration & scenes",
    navStoryDesc: "Scripts & dialogue LLMs",
    navAdDesc: "Characters, sets & props",
    navCartoonDesc: "Story book & comic book",
    navEditorDesc: "Multi-track NLE & FFmpeg",
    navApiDesc: "Local & optional cloud APIs",
    navCostDesc: "Estimator & spend ledger",
    navSettingsDesc: "Auto-save, theme & app",
    localActive: "Local Active",
    paidActive: "Paid Active",
    save: "Save",
    saved: "Saved",
    generate: "Generate",
    exportScript: "Export Script",
    printPdf: "Print to PDF",
    freeLocalBadge: "FREE / LOCAL",
    optionalPaidBadge: "OPTIONAL PAID",
    audienceTitle: "AI Film Concept & Scene Planner",
    audienceSubtitle:
      "Define who you are reaching, lock your campaign goal and CTA, pick your target format, and track your end-to-end production.",
    storyTitle: "Story & Dialogue Studio",
    storySubtitle:
      "Build multi-scene scripts and dialogue flows using local OpenAI-compatible LLMs (LM Studio, Ollama) or optional cloud APIs (OpenRouter, Gemini).",
    adTitle: "Ad Studio — Banner, Picture & Video Generator",
    adSubtitle:
      "Design high-converting ad banners, social visuals, and video ad prompts across 16:9, 9:16, 1:1, and 4:5 aspect ratios.",
    cartoonTitle: "Cartoon Animation & Comic Book Studio",
    cartoonSubtitle:
      "Plan cartoon animated video scenes and edit multi-panel comic book pages with speech/thought bubbles ready to print to PDF.",
    editorTitle: "Multi-Track NLE Video Editor",
    editorSubtitle:
      "Filmora-style workspace with Media Library, Preview Monitor, Inspector, 6 tracks (V2, V1, A1, A2, A3, T1), and dynamic FFmpeg assembly.",
    apiTitle: "Unified API Hub",
    apiSubtitle:
      "Configure FREE/LOCAL engines first and enable OPTIONAL PAID cloud providers only when needed. All settings persist in localStorage.",
    costTitle: "Live Cost Estimator & Spend Ledger",
    costSubtitle:
      "Real-time USD/INR (~₹84) budget forecasting based on your enabled APIs plus an editable actual spend ledger saved locally.",
  },
  bn: {
    appTagline: "হাইব্রিড লোকাল-ফার্স্ট ও ক্লাউড এআই প্রোডাকশন সুইট",
    desktopReady: "Tauri v2 নেটিভ",
    browserPreview: "ওয়েব প্রিভিউ",
    navProjects: "প্রজেক্ট",
    navAudience: "অডিয়েন্স ও ফ্লো",
    navStory: "স্টোরি স্টুডিও",
    navAd: "ইমেজ জেনারেশন",
    navCartoon: "বুক পাবলিশার্স",
    navEditor: "ভিডিও এডিটর",
    navApi: "এপিআই হাব",
    navCost: "খরচ ট্র্যাকার",
    navSettings: "সেটিংস",
    navProjectsDesc: "তৈরি, ওপেন ও ড্র্যাগ-ড্রপ",
    navAudienceDesc: "টার্গেটিং ও ৪-ধাপের ফ্লো",
    navStoryDesc: "স্ক্রিপ্ট ও ডায়ালগ LLM",
    navAdDesc: "ক্যারেক্টার, ব্যাকগ্রাউন্ড ও প্রপস",
    navCartoonDesc: "স্টোরি বুক ও কমিক বুক",
    navEditorDesc: "মাল্টি-ট্র্যাক NLE ও FFmpeg",
    navApiDesc: "লোকাল ও অপশনাল ক্লাউড API",
    navCostDesc: "খরচ হিসাব ও লেজার",
    navSettingsDesc: "অটো-সেভ, থিম ও অ্যাপ",
    localActive: "লোকাল সক্রিয়",
    paidActive: "পেইড সক্রিয়",
    save: "সেভ করুন",
    saved: "সেভ হয়েছে",
    generate: "তৈরি করুন",
    exportScript: "স্ক্রিপ্ট এক্সপোর্ট",
    printPdf: "PDF প্রিন্ট",
    freeLocalBadge: "ফ্রি / লোকাল",
    optionalPaidBadge: "অপশনাল পেইড",
    audienceTitle: "অডিয়েন্স প্রোফাইল ও ৪-ধাপের প্রোডাকশন ফ্লো",
    audienceSubtitle:
      "আপনার টার্গেট দর্শক, ক্যাম্পেইন লক্ষ্য, CTA এবং ফরম্যাট নির্ধারণ করে শুরু থেকে শেষ পর্যন্ত প্রোডাকশন ট্র্যাক করুন।",
    storyTitle: "স্টোরি ও ডায়ালগ স্টুডিও",
    storySubtitle:
      "লোকাল LLM (LM Studio, Ollama) অথবা অপশনাল ক্লাউড API (OpenRouter, Gemini) দিয়ে সিন ও ডায়ালগ তৈরি করুন।",
    adTitle: "অ্যাড স্টুডিও — ব্যানার, ছবি ও ভিডিও জেনারেটর",
    adSubtitle:
      "১৬:৯, ৯:১৬, ১:১ ও ৪:৫ রেশিওতে আকর্ষণীয় অ্যাড ব্যানার, সোশ্যাল ছবি ও ভিডিও প্রম্পট তৈরি করুন।",
    cartoonTitle: "কার্টুন অ্যানিমেশন ও কমিক বুক স্টুডিও",
    cartoonSubtitle:
      "কার্টুন ভিডিও সিন প্ল্যান করুন এবং স্পিচ/থট বাবলসহ মাল্টি-প্যানেল কমিক বুক পেজ এডিট ও PDF প্রিন্ট করুন।",
    editorTitle: "মাল্টি-ট্র্যাক NLE ভিডিও এডিটর",
    editorSubtitle:
      "মিডিয়া লাইব্রেরি, প্রিভিউ মনিটর, ইন্সপেক্টর, ৬টি ট্র্যাক (V2, V1, A1, A2, A3, T1) ও ডায়নামিক FFmpeg স্ক্রিপ্ট এক্সপোর্ট।",
    apiTitle: "ইউনিফাইড API হাব",
    apiSubtitle:
      "প্রথমে ফ্রি/লোকাল ইঞ্জিন সেটআপ করুন এবং প্রয়োজন হলে অপশনাল পেইড ক্লাউড প্রোভাইডার চালু করুন। সব সেটিং localStorage-এ সেভ থাকে।",
    costTitle: "লাইভ খরচ এস্টিমেটর ও ব্যয় লেজার",
    costSubtitle:
      "সক্রিয় API অনুযায়ী রিয়েল-টাইম USD/INR (~₹৮৪) বাজেট হিসাব এবং লোকালি সেভ হওয়া আসল খরচের তালিকা।",
  },
};

export function t(lang: Language): TranslationSet {
  return TRANSLATIONS[lang];
}
