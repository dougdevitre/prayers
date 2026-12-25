// The Easter season pack's own words: what the songs (kids/songs.json) don't
// already say. scripts/build-kids-pack.js lays it out, and
// scripts/kids-packs.js lists it with the other season packs.
//
// `reviewed` says whether the pack is released. While it is false the PDF
// carries the draft note and no page on the site links to it. Releasing it
// is setting the flag to true, adding the pack's slug to RELEASED in
// tests/kids-pack.test.js, and rebuilding the pack (npm run build:kids-pack)
// and the pages (npm run build:seo). Every step is in the README, under
// "Releasing a preview".
//
// Bible passages are given by reference and told in our own words, never
// quoted, so there is no translation to license or to check. The session plan
// and the care notes are the Lent pack's own, so the two cannot drift apart.

const lent = require("./kids-pack-lent.js");

module.exports = {
  slug: "easter-season",
  file: "Easter-Season-Pack.pdf",
  title: "Easter Season",
  subtitle: "Four songs, lessons and coloring pages from Easter to Pentecost",
  reviewed: false,
  draft: lent.draft,
  years: lent.years,
  seasons: ["Easter"],
  season: "Easter",
  // Days from Easter Sunday. The Ascension is the fortieth day, counting
  // Easter Sunday as the first, so it is 39 days on; Pentecost is the fiftieth.
  dates: [["Easter Sunday", 0], ["Divine Mercy Sunday", 7], ["Ascension (Thursday)", 39], ["Ascension, where it is kept on Sunday", 42], ["Pentecost", 49]],
  datesNote: "The Ascension is forty days after Easter, on a Thursday. Many places keep it on the following Sunday instead, so check your parish calendar.",
  path: {
    title: "My path to Pentecost",
    text: "Easter lasts fifty days. Start on Easter Sunday. Each day, do one small thing and color a step: one color for each kind. Missed a day? Just go on from today. The steps with two rings are the days we sing about: Easter Sunday (1), Divine Mercy Sunday (8), the Ascension (40) and Pentecost (50). If your parish keeps the Ascension on Sunday, that is step 43.",
    key: ["Sing", "Forgive", "Share"],
    steps: 50, perRow: 10, gap: 64.4, r: 23, end: "Pentecost!", starR: 92, starInner: 0.68, marks: [1, 8, 40, 50]
  },
  // Four icons on the cover, where the Lent pack has seven: keep them together.
  css: ".icons{justify-content:flex-start;gap:30px}\n",

  lessons: [
    {
      slug: "easter-sunday",
      ref: "Luke 24:1–12",
      tell: "Very early on Sunday morning, the women who loved Jesus went back to the tomb. The big stone had been rolled away, and the tomb was empty! Two men in shining clothes told them that Jesus was not there. He was alive, just as he had promised. The women went and told his friends. Peter ran to the tomb to see for himself, and he went home full of wonder.",
      talk: ["How do you think the women felt when they found the tomb empty?", "Who do you tell first when you have good news?", "Where do you see new life growing?"],
      make: {
        title: "An Alleluia banner",
        need: "Eight sheets of paper, crayons, tape",
        steps: ["Write one big letter of ALLELUIA on each sheet, in outline.", "Share out the letters and color them with the brightest colors you have.", "Tape them up in a row and say the word together."]
      },
      pray: "Jesus, you are risen! Thank you for new life, and for joy that is stronger than sadness. Help us to share good news all fifty days. Alleluia! Amen.",
      know: "Easter is a season, not one day: fifty days, from Easter Sunday to Pentecost. Its color is white, and gold may also be used. A child may ask about someone who has died. You do not need all the answers. “We trust them to God, who loves them” is enough, and so is listening."
    },
    {
      slug: "divine-mercy-sunday",
      ref: "John 20:19–29",
      tell: "On Easter evening, Jesus’ friends were hiding behind locked doors. Jesus came and stood with them and greeted them with peace. They were so glad! He sent them out to share God’s forgiveness. Thomas was not there, and he could not believe it. A week later Jesus came again. He showed Thomas his hands and his side, and Thomas believed.",
      talk: ["How does it feel when someone forgives you?", "Why do you think Jesus came back when Thomas was there?", "Which is harder to say: “I’m sorry” or “I forgive you”?"],
      make: {
        title: "Peace cards",
        need: "Paper, crayons",
        steps: ["Fold a sheet of paper in half to make a card.", "On the front, write PEACE or draw a heart with rays of light.", "Inside, draw or write a kind message. Give the card to someone at home."]
      },
      pray: "Jesus, I trust in you. Thank you for forgiving us every time we are sorry. Help us to forgive each other and to share your peace. Amen.",
      know: "Divine Mercy Sunday is the Second Sunday of Easter, one week after Easter Sunday, and its color is white. Mercy is love that forgives and helps. Forgiving never means keeping a secret or putting up with being hurt: a child can forgive and still tell a trusted adult. The partner practice in the song is pretend, and a child can skip the high five and the hand on a neighbor’s shoulder."
    },
    {
      slug: "ascension",
      ref: "Acts 1:3–12; Luke 24:50–53",
      tell: "For forty days after Easter, Jesus kept visiting his friends. Then he led them out to a hill. He promised that the Holy Spirit would come and make them strong, and he asked them to tell the whole world about him. He lifted his hands and blessed them. Then he was taken up to heaven, and a cloud hid him from their eyes. His friends went back to the city full of joy.",
      talk: ["How do you think his friends felt as they watched?", "When do you feel that Jesus is close to you?", "Who could you tell that Jesus loves them?"],
      make: {
        title: "Go-and-tell streamers",
        need: "Paper strips, crayons, tape, a craft stick each",
        steps: ["On each strip, draw or write a place you go: home, school, the park.", "Tape the strips to one end of the stick.", "Wave the streamers for the last chorus, then take them home."]
      },
      pray: "Jesus, you are in heaven, and you are with us always. Bless us as you blessed your friends. Send us out to share your love wherever we go. Amen.",
      know: "The Ascension comes forty days after Easter, on a Thursday. In many places it is kept on the following Sunday, so check your parish calendar. Its color is white. A goodbye can puzzle or sadden a child. Jesus has not left us: he promised to be with us always, and we meet him when we pray and at Mass."
    },
    {
      slug: "pentecost",
      // The color of the day, where it is not the season's white and gold:
      // these three pages are printed in it. It has to agree with the color
      // the song's own "feast" names in kids/songs.json.
      color: "red",
      ref: "Acts 2:1–11",
      tell: "On the day of Pentecost, Jesus’ friends were all together in one house. Suddenly there was a sound like a strong wind, and it filled the whole house. Something like small flames came to rest on each of them, and they were all filled with the Holy Spirit. The Spirit made them brave. They told everyone about God, and people from many countries each heard it in their own language.",
      talk: ["What can the wind do, even though we cannot see it?", "When do you need courage?", "What is one gift you could use to help someone?"],
      make: {
        title: "Flame headbands",
        need: "Paper strips, red, orange and yellow paper, scissors, crayons, tape",
        steps: ["Cut a flame shape from red, orange or yellow paper.", "On the flame, draw or write one gift you can share.", "Tape the flame to a paper strip. An adult fits the strip around each head and tapes it."]
      },
      pray: "Come, Holy Spirit. Fill our hearts with your love. Give us courage, and help us to use our gifts for others. Amen.",
      know: "Pentecost comes fifty days after Easter and is the last day of the Easter season. Its color is red. The wind and the fire in the story are signs of God’s strength and love, and they did not hurt anyone. Some children find it hard to name something they are good at, so have a kind, true word ready for every child."
    }
  ],

  session: lent.session,
  care: lent.care,

  letters: [
    {
      lang: "en",
      kicker: "A note for home",
      hello: "Dear families,",
      body: [
        "Easter is more than one day. It is a season of fifty days, from Easter Sunday to Pentecost. This year the children are learning it through short songs with hand motions, a story and something to make.",
        "You don’t need to know the songs, or anything special, to join in. If this season is a hard one for your family, do only what helps."
      ],
      listTitle: "Three small things to try at home",
      list: [
        ["Sing.", "Say or sing “Alleluia” as a family before a meal or at bedtime."],
        ["Forgive.", "Practice saying “I’m sorry” and “I forgive you.”"],
        ["Share.", "Use one gift to help someone: draw a card, carry a bag, tell a joke."]
      ],
      sing: "Sing with us",
      singText: "Every song is free to watch, with the words on screen. No sign-in and no ads:",
      fields: ["We meet on", "Please bring", "Questions? Contact"],
      bye: "With gratitude,"
    },
    {
      lang: "es",
      title: "El tiempo de Pascua",
      kicker: "Una nota para la casa",
      hello: "Queridas familias:",
      body: [
        "La Pascua es más que un solo día. Es un tiempo de cincuenta días, desde el Domingo de Pascua hasta Pentecostés. Este año los niños lo están aprendiendo con canciones cortas con gestos, una historia y una manualidad.",
        "No hace falta saber las canciones, ni nada especial, para participar. Si este tiempo es difícil para su familia, hagan solo lo que les ayude."
      ],
      listTitle: "Tres cosas pequeñas para probar en casa",
      list: [
        ["Cantar.", "Digan o canten “Aleluya” en familia antes de comer o al acostarse."],
        ["Perdonar.", "Practiquen decir “lo siento” y “te perdono”."],
        ["Compartir.", "Usen un don para ayudar a alguien: dibujar una tarjeta, cargar una bolsa, contar un chiste."]
      ],
      sing: "Canten con nosotros",
      singText: "Todas las canciones se pueden ver gratis, con la letra en pantalla, sin registro ni anuncios. Por ahora están en inglés:",
      fields: ["Nos reunimos", "Por favor, traigan", "¿Preguntas? Llamen o escriban a"],
      bye: "Con gratitud,"
    }
  ]
};
