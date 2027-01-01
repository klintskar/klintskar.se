import type { Locale } from "./i18n";

/**
 * Everything the home page says about Jacob. Each text is written once in
 * English and once in Swedish, so this is the only file to change when there is
 * a new job or project.
 */
export const contact = {
  // Scrambled, see hidden-contact.ts. Without a value the pages show name@example.com.
  emailCode: process.env.NEXT_PUBLIC_CONTACT_EMAIL_CODE || "bW9jLmVscG1heGVAZW1hbg==",
  github: "https://github.com/klintskar",
  linkedin: "https://www.linkedin.com/in/jacob-klintsk%C3%A4r-b02868296/",
};

export function getPortfolio(locale: Locale) {
  const say = (en: string, sv: string) => (locale === "sv" ? sv : en);

  return {
    title: say(
      "I build AI tools and run my own servers.",
      "Jag bygger AI‑verktyg och driver mina egna servrar.",
    ),
    intro: say(
      "I'm Jacob Klintskär, in my fifth and final year of a Master of Science in Engineering in Information Technology at Uppsala University. I'm doing my master thesis in spring 2027 and graduate that summer.",
      "Jag heter Jacob Klintskär och går femte och sista året på civilingenjörsprogrammet i informationsteknologi vid Uppsala universitet. Jag gör mitt examensarbete våren 2027 och tar examen samma sommar.",
    ),
    emailMe: say("Email me", "Mejla mig"),
    showEmail: say("Show email address", "Visa mejladressen"),
    portrait: say("Portrait of Jacob Klintskär", "Porträtt av Jacob Klintskär"),

    thesis: {
      heading: say(
        "Master thesis: AI advice you can check",
        "Examensarbete: AI-råd som går att kontrollera",
      ),
      where: say("With Brikka Labs, spring 2027", "Med Brikka Labs, våren 2027"),
      short: say(
        "How AI that supports decisions in production can explain its answers, and how those answers can be checked and traced. Done with Brikka Labs.",
        "Hur AI som stödjer beslut i produktion kan förklara sina svar, och hur svaren kan kontrolleras och spåras. Görs med Brikka Labs.",
      ),
      text: [
        say(
          "AI can help people in a factory decide what to do now and how to plan ahead. A wrong answer can cost material, time or safety, so they need to see what the answer is based on and how certain it is.",
          "AI kan hjälpa människor i en fabrik att avgöra vad som ska göras nu och hur de ska planera framåt. Ett felaktigt svar kan kosta material, tid eller säkerhet, så de behöver se vad svaret bygger på och hur säkert det är.",
        ),
        say(
          "We are two students doing the thesis together. My part is checking the answers: finding methods that catch claims without support, and making it possible to trace an answer back to the data and the version of the system behind it. My thesis partner focuses on which explanations different users need.",
          "Vi är två studenter som gör arbetet tillsammans. Min del är att kontrollera svaren: att hitta metoder som upptäcker påståenden utan stöd, och att göra det möjligt att spåra ett svar till de data och den version av systemet som ligger bakom. Min medstudent fokuserar på vilka förklaringar olika användare behöver.",
        ),
      ],
    },

    course: {
      heading: say(
        "Project course: answers about the law, with the source attached",
        "Projektkurs: svar om lagen, med källan bifogad",
      ),
      where: say(
        "Uppsala University with Brikka Labs, for Thermo Fisher Scientific in Uppsala",
        "Uppsala universitet med Brikka Labs, för Thermo Fisher Scientific i Uppsala",
      ),
      short: say(
        "An AI assistant that helps Thermo Fisher Scientific in Uppsala find and understand the regulations they follow. A group project at Uppsala University, done with Brikka Labs.",
        "En AI-assistent som hjälper Thermo Fisher Scientific i Uppsala att hitta och förstå reglerna de följer. Ett grupprojekt vid Uppsala universitet, i samarbete med Brikka Labs.",
      ),
      text: [
        say(
          "The team that looks after environment, health and safety has a lot of laws and regulations to follow. Working out which ones matter for a certain question takes plenty of reading by hand.",
          "Teamet som ansvarar för miljö, hälsa och säkerhet har många lagar och regler att följa. Att ta reda på vilka som gäller för en viss fråga kräver mycket läsning för hand.",
        ),
        say(
          "We are building an assistant they can ask in plain language. It finds the relevant rules, explains how they apply and shows the passages it used. People check the answer and make the decision.",
          "Vi bygger en assistent som de kan fråga med vanligt språk. Den hittar reglerna som är relevanta, förklarar hur de gäller och visar styckena den använde. Människor kontrollerar svaret och fattar beslutet.",
        ),
        say(
          "We are four students in the group. I work on finding the right rules by topic, and on making every answer traceable to its source.",
          "Vi är fyra studenter i gruppen. Jag arbetar med att hitta rätt regler utifrån ämne, och med att varje svar ska gå att spåra till sin källa.",
        ),
      ],
      demo: {
        label: say(
          "Illustration: a question goes in, the relevant rules are found, and the answer shows its sources.",
          "Illustration: en fråga ställs, relevanta regler hittas och svaret visar sina källor.",
        ),
        question: say("What applies when we store chemicals?", "Vad gäller när vi förvarar kemikalier?"),
        finding: say("Finding the relevant rules", "Hittar relevanta regler"),
        answer: say("These rules apply, and here is why.", "De här reglerna gäller, och här är varför."),
        source: say("Source", "Källa"),
      },
    },

    jobsHeading: say("Experience", "Erfarenhet"),
    jobs: [
      {
        id: "decerno",
        when: say("Jun–Aug 2025", "Jun–aug 2025"),
        role: say("Summer intern, development and test automation", "Sommarpraktikant, utveckling och testautomatisering"),
        place: say("Decerno, for Fastighetsbyrån", "Decerno, för Fastighetsbyrån"),
        text: say(
          "Worked as a consultant for Fastighetsbyrån, a Swedish estate agency chain, on making their test environment more like real life. I built a bot that behaves like an estate agent and fills the test offices with realistic data, so new versions can be tested under conditions close to real use.",
          "Arbetade som konsult för Fastighetsbyrån med att göra deras testmiljö mer lik verkligheten. Jag byggde en bot som beter sig som en mäklare och fyller testkontoren med verklighetstrogen data, så att nya versioner kan testas under förhållanden som liknar verklig användning.",
        ),
        tech: ["TypeScript", "Playwright", "Azure DevOps"],
        link: null,
      },
      {
        id: "energikontoret",
        when: "2025",
        role: say("AI project, saving energy in buildings", "AI-projekt, energieffektivisering i fastigheter"),
        place: say("Energikontoret Region Örebro län, with Uppsala University", "Energikontoret Region Örebro län, med Uppsala universitet"),
        text: say(
          "One of five students who made an AI bot that suggests how buildings can use less energy. We built one version that looks things up in documents and one that does not, and compared them.",
          "En av fem studenter som tog fram en AI-bot som föreslår hur fastigheter kan använda mindre energi. Vi byggde en variant som slår upp svar i dokument och en utan, och jämförde dem.",
        ),
        tech: ["AI", "RAG"],
        link: {
          label: say("Read their post on LinkedIn", "Läs deras inlägg på LinkedIn"),
          href: "https://www.linkedin.com/posts/energikontoret-region-orebro-lan_energieffektivisering-aibot-fastigheter-ugcPost-7361687204043153408-U5rj",
        },
      },
    ],

    projectsHeading: say("Projects", "Projekt"),
    server: {
      name: say("The server you are visiting", "Servern du besöker"),
      text: say(
        "This page comes from a Linux computer I run myself. It also hosts game servers for my friends, a 3D map of our Minecraft world, and a server manager I develop with the help of AI.",
        "Den här sidan kommer från en Linuxdator som jag driver själv. Där finns också spelservrar för mina vänner, en 3D-karta över vår Minecraft-värld och en serverhanterare som jag utvecklar med hjälp av AI.",
      ),
      tech: ["Linux", "Next.js", "TypeScript", "Python"],
      running: say("running now", "igång nu"),
      players: say("players online", "spelare inne"),
      memory: say("memory in use", "minne används"),
      status: say("See the live status", "Se status live"),
      map: say("Explore the map", "Utforska kartan"),
    },
    projects: [
      {
        name: say("Discord bot that talks back", "Discord-bot som svarar"),
        text: say(
          "A bot that joins a live Discord call and talks in real time. Its personality is tuned to my friends' sense of humour.",
          "En bot som är med i ett Discord-samtal och pratar i realtid. Personligheten är anpassad efter mina vänners humor.",
        ),
        tech: ["LLM", "Discord"],
      },
      {
        name: say("Networked game", "Nätverksspel"),
        text: say(
          "A game with a separate client and server that talk to each other over the network.",
          "Ett spel med separat klient och server som pratar med varandra över nätverket.",
        ),
        tech: ["Python", "Arcade"],
      },
      {
        name: say("Reference counting in C", "Referensräkning i C"),
        text: say(
          "A library that keeps track of memory and frees it when nothing uses it any more.",
          "Ett bibliotek som håller reda på minne och frigör det när inget längre använder det.",
        ),
        tech: ["C"],
      },
      {
        name: say("HTTP proxy", "HTTP-proxy"),
        text: say(
          "A small proxy I wrote to learn how web traffic works underneath.",
          "En liten proxy som jag skrev för att lära mig hur webbtrafik fungerar under ytan.",
        ),
        tech: ["Python"],
      },
    ],

    skillsHeading: say("What I work with", "Det jag arbetar med"),
    skills: [
      { name: say("Languages", "Språk"), items: ["Python", "Java", "C", "JavaScript", "TypeScript", "HTML/CSS", "Assembly", "MATLAB"] },
      { name: say("Tools", "Verktyg"), items: ["Git", "Linux", "Playwright", "Azure DevOps", "VS Code"] },
      { name: say("Databases", "Databaser"), items: ["MySQL", "Firebase", "Cosmos DB"] },
      {
        name: say("Security", "Säkerhet"),
        items: [
          say(
            "Several university courses and the Linux Foundation's course on the EU Cyber Resilience Act (2025)",
            "Flera universitetskurser och Linux Foundations kurs om EU:s Cyber Resilience Act (2025)",
          ),
        ],
      },
    ],
    educationHeading: say("Education", "Utbildning"),
    education: {
      when: "2022–2027",
      name: say("Master of Science in Engineering, Information Technology", "Civilingenjör i informationsteknologi"),
      place: say("Uppsala University", "Uppsala universitet"),
      text: say(
        "AI, machine learning, algorithms, databases, computer networks, software engineering, user-centred design and security.",
        "AI, maskininlärning, algoritmer, databaser, datornätverk, programvaruteknik, användarcentrerad design och säkerhet.",
      ),
    },

    contactHeading: say("Say hello", "Hör av dig"),
    girlfriend: {
      text: say("My girlfriend Vera crochets, and sells what she makes on her own site:", "Min flickvän Vera virkar, och säljer sina virkningar på sin egen sida:"),
      href: "https://cozycrafts.se",
      label: "cozycrafts.se",
    },

    terminal: {
      label: say("Terminal about Jacob", "Terminal om Jacob"),
      hint: say("Type a command, or press one below.", "Skriv ett kommando, eller tryck på ett här under."),
      input: say("Command", "Kommando"),
      unknown: say("command not found. Try: help", "kommandot finns inte. Prova: help"),
      loading: say("Asking the server…", "Frågar servern…"),
      failed: say("The server did not answer. Try again soon.", "Servern svarade inte. Försök igen snart."),
      sudo: say("Nice try. You are not in the sudoers file.", "Bra försök. Du finns inte i sudoers-filen."),
      online: say("online", "igång"),
      offline: say("offline", "nere"),
      players: say("players", "spelare"),
    },
  };
}

export type Portfolio = ReturnType<typeof getPortfolio>;
