export const LANGUAGES = {
  en: "English",
  hi: "हिन्दी",
  mr: "मराठी",
  "hi-Latn": "Hinglish",
} as const;

export type DemoLanguage = keyof typeof LANGUAGES;
export type DemoScenario = "conversation" | "hazard" | "rest";

interface Dialogue {
  driver: string;
  rovo: string;
}

export const SCENARIOS: Record<
  DemoScenario,
  { title: string; description: string; outcome: string; dialogue: Record<DemoLanguage, Dialogue> }
> = {
  conversation: {
    title: "Start a conversation",
    description: "A driver asks Rovo to talk.",
    outcome: "Rovo uses the driver’s preferred language and remembers their destination.",
    dialogue: {
      en: {
        driver: "Hey Rovo, can we talk for a bit?",
        rovo: "Of course, Amit. You said you’re heading home to Pune. How’s the drive going?",
      },
      hi: {
        driver: "Hey Rovo, थोड़ी बात करें?",
        rovo: "ज़रूर, अमित। तुमने बताया था कि तुम पुणे, घर जा रहे हो। सफ़र कैसा चल रहा है?",
      },
      mr: {
        driver: "Hey Rovo, थोड्या गप्पा मारू या?",
        rovo: "नक्की, अमित. तू पुण्याला घरी चाललायस असं सांगितलं होतंस. प्रवास कसा चाललाय?",
      },
      "hi-Latn": {
        driver: "Hey Rovo, thodi der baat karein?",
        rovo: "Bilkul, Amit. Tumne bataya tha ki Pune ghar ja rahe ho. Drive kaisi chal rahi hai?",
      },
    },
  },
  hazard: {
    title: "Pothole ahead",
    description: "A warning comes in mid-chat.",
    outcome: "The RoadWatch warning takes priority, and Rovo pauses the conversation.",
    dialogue: {
      en: {
        driver: "I’m looking forward to getting home.",
        rovo: "Pothole ahead in about 200 metres.",
      },
      hi: {
        driver: "बस अब घर पहुँचने का इंतज़ार है।",
        rovo: "लगभग 200 मीटर आगे सड़क पर गड्ढा है।",
      },
      mr: {
        driver: "आता घरी पोहोचायची वाट बघतोय.",
        rovo: "साधारण 200 मीटर पुढे रस्त्यावर खड्डा आहे.",
      },
      "hi-Latn": {
        driver: "Bas ab ghar pahunchne ka wait hai.",
        rovo: "Aage lagbhag 200 metre par pothole hai.",
      },
    },
  },
  rest: {
    title: "Feeling sleepy",
    description: "The driver says they feel tired.",
    outcome: "Rovo pauses the conversation and suggests a rest break.",
    dialogue: {
      en: {
        driver: "Hey Rovo, I’m feeling sleepy.",
        rovo: "Please pull over somewhere safe and rest. I’ll pause our chat.",
      },
      hi: {
        driver: "Hey Rovo, मुझे नींद आ रही है।",
        rovo: "किसी सुरक्षित जगह पर गाड़ी रोककर आराम करो। हम बात बाद में करेंगे।",
      },
      mr: {
        driver: "Hey Rovo, मला झोप येतेय.",
        rovo: "सुरक्षित ठिकाणी गाडी थांबव आणि आराम कर. आपण नंतर बोलू.",
      },
      "hi-Latn": {
        driver: "Hey Rovo, mujhe neend aa rahi hai.",
        rovo: "Kisi safe jagah gaadi roko aur rest karo. Hum baad mein baat karenge.",
      },
    },
  },
};
