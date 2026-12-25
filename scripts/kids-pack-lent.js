// The Lent and Holy Week pack's own words: what the songs (kids/songs.json)
// don't already say. scripts/build-kids-pack.js lays it out, and
// scripts/kids-packs.js lists it with the other season packs.
//
// `reviewed` says whether the pack is released. While it is false the PDF
// carries the draft note and no page on the site links to it. Releasing it
// is setting the flag to true, adding the pack's slug to RELEASED in
// tests/kids-pack.test.js, and rebuilding the pack (npm run build:kids-pack)
// and the pages (npm run build:seo). Every step is in the README, under
// "Releasing a preview". Released in December 2026.
//
// Bible passages are given by reference and told in our own words, never
// quoted, so there is no translation to license or to check.

module.exports = {
  slug: "lent-holy-week",
  file: "Lent-and-Holy-Week-Pack.pdf",
  title: "Lent and Holy Week",
  subtitle: "Seven songs, lessons and coloring pages for the road to Easter",
  reviewed: true,
  draft: "Preview: the lesson text is a draft awaiting review by a pastoral advisor.",
  years: [2027, 2028, 2029],
  // The seasons of kids/songs.json the pack covers, in order: one lesson a song.
  seasons: ["Lent", "Holy Week"],
  // The season whose colors the pack wears, and whose section of
  // /kids/church-year offers the download.
  season: "Lent",
  // The days in the table on the page for the person leading. A number is
  // days from Easter Sunday, "MM-DD" a fixed day, and "st-joseph" the one
  // day with a rule of its own (stJoseph in scripts/build-kids-pack.js).
  dates: [["Ash Wednesday", -46], ["St. Patrick", "03-17"], ["St. Joseph", "st-joseph"], ["Palm Sunday", -7],
    ["Holy Thursday", -3], ["Good Friday", -2], ["Holy Saturday", -1], ["Easter Sunday", 0]],
  // The page to color at the back: a step a day.
  path: {
    title: "My path to Easter",
    text: "Lent has forty days, not counting Sundays. Start on Ash Wednesday. Each day but Sunday, do one small thing and color a step: one color for each kind. Missed a day? Just go on from today.",
    key: ["Pray", "Fast", "Give"],
    steps: 40, perRow: 8, end: "Easter!"
  },

  lessons: [
    {
      slug: "ash-wednesday",
      ref: "Matthew 6:1–18",
      tell: "Jesus told his friends how to pray, how to fast and how to give. He said not to do these things to show off. God sees the good we do quietly, even when nobody else notices.",
      talk: ["When have you wanted a fresh start?", "Why might Jesus want us to do kind things quietly?", "What is one small thing you could do for someone this week?"],
      make: {
        title: "A path to Easter",
        need: "The “My path to Easter” page from the back of this pack, crayons",
        steps: ["Give each child a path page.", "Color step 1 together. The colors stand for pray, fast and give.", "Choose one small thing to do before the next step."]
      },
      pray: "God, thank you for fresh starts. Help us to pray, to share and to be kind. Walk with us all the way to Easter. Amen.",
      know: "Ashes are a sign that we want to turn back to God. A child who would rather not receive them can simply come along or stay with you. For children, “fasting” means giving up something small, such as a game or a treat. It should never mean skipping meals."
    },
    {
      slug: "st-patrick",
      ref: "Matthew 28:16–20",
      tell: "Jesus sent his friends to tell the whole world about him, and he promised to be with them always. Many years later, Patrick was taken from his home to Ireland and made to work there. He prayed every day. He got home safely, and then he bravely went back to tell the people of Ireland about God.",
      talk: ["What helped Patrick to be brave?", "Who first told you about God?", "How can you show someone that God loves them without using any words?"],
      make: {
        title: "Shamrock cards",
        need: "Green paper, scissors, glue, crayons",
        steps: ["Cut out three paper hearts and a stem.", "Glue the points of the hearts together to make one shamrock.", "Write Father, Son and Holy Spirit on the leaves. Take it home and tell someone about it."]
      },
      pray: "Father, Son and Holy Spirit, be with us today. Make us brave like Saint Patrick, and kind to everyone we meet. Amen.",
      know: "The shamrock is a traditional story about Patrick, and only a picture. The leaves are parts of one plant, but Father, Son and Holy Spirit are not parts of God: each is fully God, and there is one God. “It’s a mystery we keep learning about” is a good answer."
    },
    {
      slug: "st-joseph",
      ref: "Matthew 1:18–24",
      tell: "Joseph had a big worry and did not know what to do. In a dream, an angel told him not to be afraid. Joseph woke up and did what God asked. He took care of Mary and Jesus, kept them safe and worked hard for them.",
      talk: ["What do you think Joseph was worried about?", "Who takes care of you?", "What job could you do to help, without being asked?"],
      make: {
        title: "Helping hands",
        need: "Paper, crayons, scissors",
        steps: ["Trace one hand and cut it out.", "On each finger, draw or write one way to help at home or at school.", "Give the hand to someone and let them choose a finger."]
      },
      pray: "God, thank you for the people who take care of us. Help us to work with love, as Saint Joseph did. Amen.",
      know: "Families come in many shapes. Say “the people who take care of you” rather than “your dad.” Joseph himself cared for Jesus as a foster father, which can mean a lot to a child who is fostered, adopted or raised by a grandparent."
    },
    {
      slug: "palm-sunday",
      ref: "Mark 11:1–10",
      tell: "Jesus came to the city of Jerusalem riding on a young donkey. The people were so happy! They spread their coats and leafy branches on the road and shouted “Hosanna!” He was a king, but a gentle one: no army and no big parade horse.",
      talk: ["How would you welcome Jesus to your street?", "Why do you think he chose a donkey?", "How can we make a new person feel welcome here?"],
      make: {
        title: "Paper palms",
        need: "Green paper, scissors, tape",
        steps: ["Fold a sheet of green paper in half the long way and cut a long leaf shape.", "Snip slanted cuts along the open edge, then unfold.", "Tape a paper stem down the middle and join the parade."]
      },
      pray: "Jesus, you are our gentle king. We are glad you are here. Help us to welcome everyone, as you do. Hosanna! Amen.",
      know: "“Hosanna” began as a cry for help, “Save us!”, and became a shout of praise. Blessed palms are not thrown away. Families can keep them at home or return them to the parish."
    },
    {
      slug: "holy-thursday",
      ref: "John 13:1–15",
      tell: "At supper, Jesus got up, tied a towel around his waist and washed his friends’ feet. That was a servant’s job! Peter was surprised. Jesus told them to take care of each other the same way. That night he also gave them bread and wine, his Body and Blood, and asked them to remember him.",
      talk: ["Why was Peter surprised?", "How does someone at home take care of you?", "What is one way you can serve at dinner tonight?"],
      make: {
        title: "Serving coupons",
        need: "Paper strips, crayons",
        steps: ["Give each child three strips.", "On each, draw a way to serve: set the table, carry a bag, share a toy.", "Take them home and give them away before Easter."]
      },
      pray: "Jesus, you washed your friends’ feet. Show us how to help each other with gentle hands and happy hearts. Amen.",
      know: "If you wash hands, ask first and let any child say no, pour their own water or be the towel holder. If you share bread, check for allergies and explain that it is ordinary bread, not the Eucharist."
    },
    {
      slug: "good-friday",
      ref: "Luke 23:33–46",
      tell: "This is the saddest part of the story, and it is not the end. Some people wanted to stop Jesus, and he died on a cross. Even then, he was kind. He asked God to forgive the people who hurt him. His mother and his friends were very sad. God’s love was still there.",
      talk: ["How do you think Jesus’ friends felt?", "What helps you when you are sad?", "Who can you talk to when something is wrong?"],
      make: {
        title: "A quiet cross",
        need: "Two craft sticks each, yarn or tape",
        steps: ["Cross the sticks and wrap the middle with yarn or tape.", "Work quietly, with soft music or none.", "Hold the crosses up for the last refrain, then put them somewhere special."]
      },
      pray: "Jesus, thank you for loving us so much. Stay close to everyone who is sad today. We know that Sunday is coming. Amen.",
      know: "Keep it simple and leave out details of the violence. Never say that a child’s mistakes hurt Jesus, or that people should put up with being hurt. Do not blame Jewish people: Jesus, Mary and his first friends were all Jewish. If a child is grieving, sit nearby and let them talk, or not."
    },
    {
      slug: "holy-saturday",
      ref: "Luke 23:50–56",
      tell: "A good man named Joseph of Arimathea laid Jesus in a tomb. The women who loved Jesus saw where it was, and then they went home and rested. It was a quiet, waiting day. After dark tonight, the Church lights a great fire and a tall candle to say that Jesus is risen.",
      talk: ["What is hard about waiting?", "What do you do when it is dark and you want to feel safe?", "What are you looking forward to tomorrow?"],
      make: {
        title: "A light in the dark",
        need: "Paper cups, a pencil, one battery tea light each",
        steps: ["Draw a cross or stars on a cup.", "An adult pokes small holes along the lines with the pencil.", "Set the cup over a battery light, dim the room a little and sing."]
      },
      pray: "God, you keep your promises. When we wait in the dark, be our light. Help us to be ready for Easter joy. Amen.",
      know: "Use battery lights, not candles, and never make the room fully dark. The song ends with a shout of “Alleluia!” Many parishes save that word for the Easter Vigil. If yours does, end with a whispered “Wait and see” and keep the shout for Easter."
    }
  ],

  // The page for the person leading: one session, the same shape every time.
  session: [
    ["3 min", "Gather", "Sign of the Cross. Say which day it is and what we will do."],
    ["5 min", "Tell the story", "Read the Bible passage from your own Bible, or tell it with the words on the lesson page."],
    ["3 min", "Talk", "Ask one or two questions. Every answer is welcome, and so is passing."],
    ["7 min", "Sing", "Teach two or three motions, then play the video twice."],
    ["10 min", "Make or color", "Do the activity, or hand out the coloring page."],
    ["2 min", "Pray", "Say the closing prayer a line at a time, with the children repeating."]
  ],
  care: [
    "No one has to talk, sing, be touched or take part. Watching is taking part.",
    "Follow your parish or school’s child-safety rules, including who may be alone with children.",
    "If a child tells you about being hurt or unsafe, stay calm and listen. Do not question them or promise to keep it secret. Get help the same day, following your safety rules and your local reporting law.",
    "In the U.S., call 911 in an emergency. The Childhelp hotline, 1-800-422-4453, is open day and night."
  ],

  letters: [
    {
      lang: "en",
      kicker: "A note for home",
      hello: "Dear families,",
      body: [
        "Lent is the forty-day walk to Easter. This year the children are learning it through short songs with hand motions, a story and something to make.",
        "You don’t need to know the songs, or anything special, to join in. If this season is a hard one for your family, do only what helps."
      ],
      listTitle: "Three small things to try at home",
      list: [
        ["Pray.", "Say one short prayer together at bedtime or before a meal."],
        ["Fast.", "Choose one small thing to do without for a day, such as a show or a treat. Children should never skip meals."],
        ["Give.", "Put aside something to share: a toy, a can of food, a kind note."]
      ],
      sing: "Sing with us",
      singText: "Every song is free to watch, with the words on screen. No sign-in and no ads:",
      fields: ["We meet on", "Please bring", "Questions? Contact"],
      bye: "With gratitude,"
    },
    {
      lang: "es",
      title: "Cuaresma y Semana Santa",
      kicker: "Una nota para la casa",
      hello: "Queridas familias:",
      body: [
        "La Cuaresma es el camino de cuarenta días hacia la Pascua. Este año los niños la están aprendiendo con canciones cortas con gestos, una historia y una manualidad.",
        "No hace falta saber las canciones, ni nada especial, para participar. Si este tiempo es difícil para su familia, hagan solo lo que les ayude."
      ],
      listTitle: "Tres cosas pequeñas para probar en casa",
      list: [
        ["Orar.", "Recen juntos una oración corta al acostarse o antes de comer."],
        ["Ayunar.", "Elijan algo pequeño que dejar por un día, como un programa o un dulce. Los niños nunca deben saltarse comidas."],
        ["Dar.", "Aparten algo para compartir: un juguete, una lata de comida, una nota amable."]
      ],
      sing: "Canten con nosotros",
      singText: "Todas las canciones se pueden ver gratis, con la letra en pantalla, sin registro ni anuncios. Por ahora están en inglés:",
      fields: ["Nos reunimos", "Por favor, traigan", "¿Preguntas? Llamen o escriban a"],
      bye: "Con gratitud,"
    }
  ]
};
