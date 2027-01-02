import type { Locale } from "./i18n";
import { contact } from "./portfolio";

/**
 * Everything the information page says, in English and Swedish. The game rules
 * are written by hand: change them here when the servers' settings change.
 */
export function getInformation(locale: Locale) {
  const say = (en: string, sv: string) => (locale === "sv" ? sv : en);

  return {
    title: say("What you find here, and how it works.", "Vad som finns här, och hur det fungerar."),
    intro: say(
      "klintskar.se is my own website, on my own computer at home. It is my portfolio, and the place where my friends find our game servers.",
      "klintskar.se är min egen hemsida, på min egen dator hemma. Den är min portfolio och platsen där mina vänner hittar våra spelservrar.",
    ),
    contents: say("On this page", "På sidan"),

    play: {
      id: "play",
      heading: say("Play on the servers", "Spela på servrarna"),
      text: say("The server status page shows what is running right now.", "På sidan Serverstatus ser du vad som är igång just nu."),
      link: say("See server status", "Se serverstatus"),
      games: [
        {
          name: "BILUM",
          game: "Minecraft: Java Edition",
          steps: [
            say("Open Minecraft and choose Multiplayer, then Add Server.", "Öppna Minecraft och välj Flera spelare och sedan Lägg till server."),
            say("Type klintskar.se as the server address.", "Skriv klintskar.se som serveradress."),
            say("Use the same game version as the server. If they differ, the game tells you which one is needed.", "Använd samma spelversion som servern. Skiljer de sig åt säger spelet vilken som behövs."),
          ],
          facts: [say("Survival without mods", "Survival utan moddar"), say("Hard difficulty", "Svårighetsgrad: svår"), say("Up to 20 players", "Upp till 20 spelare")],
        },
        {
          name: "Dragontopia",
          game: "ARK: Survival Ascended",
          steps: [
            say("Open the list of unofficial servers in the game.", "Öppna listan med inofficiella servrar i spelet."),
            say("Search for bob (Dragontopia).", "Sök efter bob (Dragontopia)."),
            say("Type the password. Ask me if you don't have it.", "Skriv lösenordet. Fråga mig om du inte har det."),
          ],
          facts: [
            say("Players against the world (PvE)", "Spelare mot världen (PvE)"),
            say("Taming and gathering 2×", "Tämjning och insamling 2×"),
            say("Hatching and growing up 10×", "Kläckning och uppväxt 10×"),
          ],
        },
      ],
    },

    rules: {
      id: "rules",
      heading: say("Rules on BILUM", "Regler på BILUM"),
      text: say(
        "BILUM is for friends, and friends of friends. If you don't know anybody who plays here, email me before you join.",
        "BILUM är till för vänner, och vänners vänner. Känner du ingen som spelar här, mejla mig innan du går med.",
      ),
      items: [
        {
          title: say("Build for the long run", "Bygg för framtiden"),
          text: say(
            "The world is permanent. What you build stays, so take your time and make something you will be proud of years from now.",
            "Världen är permanent. Det du bygger blir kvar, så ta dig tid och skapa något som du är stolt över även om många år.",
          ),
        },
        {
          title: say("Take care of the landscape", "Var rädd om landskapet"),
          text: say(
            "Let your builds fit in with their surroundings, and leave places at least as beautiful as you found them.",
            "Låt det du bygger passa in i omgivningen, och lämna platser minst lika vackra som du fann dem.",
          ),
        },
        {
          title: say("Respect what others have made", "Respektera det andra har skapat"),
          text: say(
            "Don't destroy, change or take anything that belongs to somebody else. If you're not sure, ask first.",
            "Förstör, ändra eller ta inget som tillhör någon annan. Är du osäker, fråga först.",
          ),
        },
      ],
    },

    account: {
      id: "account",
      heading: say("Accounts", "Konton"),
      items: [
        {
          title: say("Who needs one?", "Vem behöver ett?"),
          text: say(
            "Anybody who wants to write to me on the site or help with the servers. You don't need an account to play, look at the map or see the server status.",
            "Den som vill skriva till mig på sidan eller hjälpa till med servrarna. Du behöver inget konto för att spela, titta på kartan eller se serverstatus.",
          ),
        },
        {
          title: say("How do I get one?", "Hur får jag ett?"),
          text: say(
            "You create it yourself. Use your real email address, because that is how I know the account is yours if you lose your password.",
            "Du skapar det själv. Använd din riktiga mejladress, för det är så jag vet att kontot är ditt om du tappar bort lösenordet.",
          ),
          link: { href: "/my-space/register", label: say("Create account", "Skapa konto") },
        },
        {
          title: say("What can I do with it?", "Vad kan jag göra med det?"),
          text: say(
            "In My Space you can write to me and see which servers are running. I can also let you use the console, or start and stop a certain server.",
            "I Min sida kan du skriva till mig och se vilka servrar som är igång. Jag kan också låta dig använda konsolen, eller starta och stoppa en viss server.",
          ),
        },
        {
          title: say("I forgot my password", "Jag har glömt lösenordet"),
          text: say(
            "Email me from the address in your account and write your username. You get a temporary password and choose a new one when you sign in.",
            "Mejla mig från adressen i ditt konto och skriv ditt användarnamn. Du får ett tillfälligt lösenord och väljer ett nytt när du loggar in.",
          ),
        },
      ],
    },

    questions: {
      id: "questions",
      heading: say("Common questions", "Vanliga frågor"),
      items: [
        {
          title: say("A server is offline. What do I do?", "En server är offline. Vad gör jag?"),
          text: say(
            "Wait a few minutes first. It may be restarting, and an ARK map can take several minutes to start. Still offline? Email me.",
            "Vänta några minuter först. Den kan hålla på att starta om, och en ARK-karta kan behöva flera minuter. Är den fortfarande offline? Mejla mig.",
          ),
        },
        {
          title: say("Can our world disappear?", "Kan vår värld försvinna?"),
          text: say(
            "The servers in use are backed up every night, and an encrypted copy is stored outside my home every week. If something breaks, up to a day of play can be lost.",
            "Servrarna som används säkerhetskopieras varje natt, och varje vecka sparas en krypterad kopia utanför mitt hem. Går något sönder kan upp till ett dygns spel gå förlorat.",
          ),
        },
        {
          title: say("Why does the browser say that the map is not secure?", "Varför säger webbläsaren att kartan inte är säker?"),
          text: say(
            "The BILUM map has its own address without encryption. It only shows the Minecraft world, and you never type anything secret there.",
            "BILUM-kartan har en egen adress utan kryptering. Den visar bara Minecraft-världen, och du skriver aldrig något hemligt där.",
          ),
        },
        {
          title: say("What is CozyCraftsByVera?", "Vad är CozyCraftsByVera?"),
          text: say("My girlfriend's own site, where she sells the things she crochets.", "Min flickväns egen sida, där hon säljer sina virkningar."),
          link: { href: "https://cozycrafts.se", label: say("Visit cozycrafts.se", "Besök cozycrafts.se") },
        },
      ],
    },

    privacy: {
      id: "privacy",
      heading: say("What is saved about you", "Vad som sparas om dig"),
      text: say(
        "The website has no ads and no visitor statistics, and I don't sell or share anything about you.",
        "Hemsidan har ingen reklam och ingen besöksstatistik, och jag säljer eller delar inget om dig.",
      ),
      rows: [
        {
          title: say("Everybody who visits", "Alla som besöker sidan"),
          text: say("A cookie that remembers your language, once you choose one.", "En kaka som minns ditt språk, när du har valt ett."),
        },
        {
          title: say("If you have an account", "Om du har ett konto"),
          text: say(
            "Your name, username, email address and messages to me. Your password is stored so that nobody can read it, not even me. Cookies keep you signed in.",
            "Ditt namn, ditt användarnamn, din mejladress och dina meddelanden till mig. Lösenordet sparas så att ingen kan läsa det, inte ens jag. Kakor håller dig inloggad.",
          ),
        },
        {
          title: say("When you create an account", "När du skapar ett konto"),
          text: say(
            "A scrambled version of your IP address, for about a day, to stop programs from creating lots of accounts.",
            "En förvrängd version av din IP-adress, i ungefär ett dygn, för att stoppa program som skapar massor av konton.",
          ),
        },
        {
          title: say("When you sign in", "När du loggar in"),
          text: say(
            "The time, your IP address and which browser you use. What you do with the servers is also logged, so that I can see what happened if something goes wrong.",
            "Tiden, din IP-adress och vilken webbläsare du använder. Det du gör med servrarna loggas också, så att jag kan se vad som hänt om något går fel.",
          ),
        },
        {
          title: say("When you talk to Ajax", "När du pratar med Ajax"),
          text: say(
            "Your chats, until you delete them. The AI runs on my computer, so they are not sent to an AI company. Files and notes that Ajax makes for you are also saved. When Ajax looks something up, the search goes to search engines such as Google and DuckDuckGo and to the pages it reads, without your name. I don't read your chats, but as the owner of the computer I technically could.",
            "Dina chattar, tills du raderar dem. AI:n körs på min dator, så de skickas inte till något AI-företag. Filer och anteckningar som Ajax gör åt dig sparas också. När Ajax letar upp något går sökningen till sökmotorer som Google och DuckDuckGo och till sidorna den läser, utan ditt namn. Jag läser inte dina chattar, men som ägare av datorn skulle jag rent tekniskt kunna göra det.",
          ),
        },
        {
          title: say("When you play", "När du spelar"),
          text: say(
            "The game servers save your player name, your character and, in their logs, chat and IP address. Worlds from the games on this website are saved in your account until you delete them. While you play them, others who are signed in and playing can see your name, unless you hide it in the multiplayer menu.",
            "Spelservrarna sparar ditt spelarnamn, din figur och, i sina loggar, chatt och IP-adress. Världar från spelen på den här hemsidan sparas i ditt konto tills du raderar dem. Medan du spelar dem kan andra inloggade som spelar se ditt namn, om du inte döljer det i flerspelarmenyn.",
          ),
        },
      ],
      remove: say(
        "Do you want to know what is saved about you, or have it removed? Email me.",
        "Vill du veta vad som finns sparat om dig, eller få det borttaget? Mejla mig.",
      ),
    },

    built: {
      id: "built",
      heading: say("How it is built", "Så är det byggt"),
      text: say(
        "Everything runs on one Linux computer at home: the website, the map and the game servers. I control it with a server manager that starts, stops and backs up the servers, both on the computer and here on the website.",
        "Allt körs på en Linuxdator hemma: hemsidan, kartan och spelservrarna. Jag styr den med en serverhanterare som startar, stoppar och säkerhetskopierar servrarna, både på datorn och här på hemsidan.",
      ),
      ai: say(
        "I build the website and the server manager with the help of AI. It is a way for me to learn to use AI responsibly, and to learn about sign-in, permissions and backups in practice.",
        "Jag bygger hemsidan och serverhanteraren med hjälp av AI. Det är ett sätt för mig att lära mig använda AI ansvarsfullt, och att lära mig om inloggning, behörigheter och säkerhetskopior i praktiken.",
      ),
      facts: [
        [say("Computer", "Dator"), "Intel Core i7-9700K, 32 GB RAM"],
        [say("System", "System"), "Debian Linux"],
        [say("Website", "Hemsida"), "Next.js, React, TypeScript, SQLite"],
        [say("Server manager", "Serverhanterare"), "Python, GTK, systemd"],
        [say("Map", "Karta"), "BlueMap"],
      ],
    },

    contact: {
      heading: say("Found a problem, or have a question?", "Hittat ett fel, eller har du en fråga?"),
      emailCode: contact.emailCode,
      show: say("Show email address", "Visa mejladressen"),
    },
  };
}
