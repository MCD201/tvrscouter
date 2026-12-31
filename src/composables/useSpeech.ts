import { onBeforeUnmount, ref } from "vue";

/*
 * Spracherkennung des Browsers, ausschließlich auf dem Gerät: Ohne
 * `processLocally` ginge der Ton an den Anbieter des Browsers. TypeScript kennt
 * diesen Teil der Schnittstelle noch nicht.
 * https://developer.mozilla.org/docs/Web/API/SpeechRecognition
 */
interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally: boolean;
  phrases?: unknown[];
  onresult: ((event: ResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
interface ResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface LocalOptions {
  langs: string[];
  processLocally: true;
}
interface RecognitionClass {
  new (): Recognition;
  available?(
    options: LocalOptions
  ): Promise<"unavailable" | "downloadable" | "downloading" | "available">;
  install?(options: LocalOptions): Promise<boolean>;
}
interface SpeechGlobals {
  SpeechRecognition?: RecognitionClass;
  webkitSpeechRecognition?: RecognitionClass;
  SpeechRecognitionPhrase?: new (phrase: string, boost: number) => unknown;
}

const LANG = "de-DE";
const LOCAL: LocalOptions = { langs: [LANG], processLocally: true };
/** 0 bis 10; hohe Werte drängen der Erkennung die Begriffe auf. */
const BOOST = 3;

export type SpeechFailure =
  | "unsupported"
  | "noLanguage"
  | "denied"
  | "noMicrophone"
  | "failed";

const FAILURES: Record<string, SpeechFailure> = {
  "not-allowed": "denied",
  "service-not-allowed": "denied",
  "audio-capture": "noMicrophone",
  "language-not-supported": "noLanguage"
};

export interface Heard<Moment> {
  text: string;
  /** Beginn und letzte Änderung der Ansage, nicht das Ende der Auswertung. */
  start: Moment;
  end: Moment;
}

export function useSpeech<Moment>(options: {
  clock: () => Moment;
  hints: () => string[];
  onHeard: (heard: Heard<Moment>) => void;
}) {
  const status = ref<"off" | "loading" | "on">("off");
  const failure = ref<SpeechFailure | null>(null);
  /** Noch nicht abgeschlossene Ansage. */
  const interim = ref("");
  let recognition: Recognition | null = null;
  let useHints = true;
  /** Steigt bei jedem Ein- und Ausschalten und entwertet Wartendes. */
  let session = 0;

  function stop(reason: SpeechFailure | null = null) {
    session++;
    failure.value = reason;
    status.value = "off";
    interim.value = "";
    recognition?.abort();
    recognition = null;
  }

  async function start() {
    const own = ++session;
    failure.value = null;
    const globals = window as unknown as SpeechGlobals;
    const Recognizer =
      globals.SpeechRecognition ?? globals.webkitSpeechRecognition;
    if (!Recognizer?.available || !Recognizer.install) {
      stop("unsupported");
      return;
    }
    status.value = "loading";
    try {
      const availability = await Recognizer.available(LOCAL);
      if (own !== session) return;
      const ready =
        availability === "available" ||
        (availability !== "unavailable" && (await Recognizer.install(LOCAL)));
      if (own !== session) return;
      if (!ready) stop("noLanguage");
      else listen(Recognizer, globals.SpeechRecognitionPhrase, own);
    } catch (error) {
      console.error(error);
      if (own === session) stop("failed");
    }
  }

  function listen(
    Recognizer: RecognitionClass,
    Phrase: SpeechGlobals["SpeechRecognitionPhrase"],
    own: number
  ) {
    const current = new Recognizer();
    const moments = new Map<number, { start: Moment; end: Moment }>();
    current.lang = LANG;
    current.continuous = true;
    current.interimResults = true;
    current.processLocally = true;
    if (useHints && Phrase && "phrases" in current) {
      current.phrases = options.hints().map(hint => new Phrase(hint, BOOST));
    }
    current.onresult = event => {
      if (own !== session) return;
      const now = options.clock();
      const open: string[] = [];
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]!;
        const text = result[0]?.transcript.trim() ?? "";
        if (!text) continue;
        const moment = moments.get(i) ?? { start: now, end: now };
        moments.set(i, moment);
        if (result.isFinal) options.onHeard({ text, ...moment });
        else {
          moment.end = now;
          open.push(text);
        }
      }
      interim.value = open.join(" ");
    };
    current.onerror = ({ error }) => {
      if (own !== session) return;
      // Nicht jedes Sprachpaket kann Begriffe bevorzugen, dann eben ohne.
      if (error === "phrases-not-supported") useHints = false;
      else if (error !== "no-speech" && error !== "aborted") {
        stop(FAILURES[error] ?? "failed");
      }
    };
    // Nach längerer Stille beendet der Browser die Erkennung von selbst.
    current.onend = () => {
      setTimeout(() => {
        if (own === session) listen(Recognizer, Phrase, own);
      }, 250);
    };
    current.start();
    recognition = current;
    interim.value = "";
    status.value = "on";
  }

  onBeforeUnmount(() => stop());

  return {
    status,
    failure,
    interim,
    toggle: () => (status.value === "off" ? void start() : stop())
  };
}
