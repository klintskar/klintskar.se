import type { Locale } from "../i18n";

/**
 * Everything that is special for each game. A new Godot game needs an entry here and its web export (without
 * threads) in APP_DATA_DIR/games/<id>. If it saves worlds like this, they end up in the player's account:
 * user://worlds/<id>.json, a JSON object with a number called played_at that changes at every save.
 */
export function getGames(locale: Locale) {
  const say = (en: string, sv: string) => (locale === "sv" ? sv : en);

  return [
    {
      id: "forest-friends",
      name: "Forest Friends",
      cover: "/forest-friends-cover.png",
      logo: "/forest-friends-logo.png",
      projectName: "Forest Friends", // config/name in project.godot
      text: say(
        "You are a forest spirit. Make friends with wild animals, build them a cosy home and chase the construction workers out of the forest.",
        "Du är ett skogsväsen. Bli vän med vilda djur, bygg ett mysigt hem åt dem och jaga ut byggarbetarna ur skogen.",
      ),
      facts: [
        say("1 to 4 players", "1 till 4 spelare"),
        say("Worlds saved in your account", "Världar sparas i ditt konto"),
        say("Keyboard and mouse", "Tangentbord och mus"),
        say("In English", "På engelska"),
      ],
    },
  ];
}

export function findGame(locale: Locale, id: string) {
  return getGames(locale).find((game) => game.id === id);
}
