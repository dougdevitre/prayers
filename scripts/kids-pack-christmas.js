// The Christmas season pack's own words: what the songs (kids/songs.json)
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
// quoted, so there is no translation to license or to check. No script tests
// that (npm run verify:scripture reads only the app's quoted verses): a
// telling that falls into a published translation's wording is caught only by
// a reader, so keep each one in its own words. The session plan and the care
// notes are the Lent pack's own, so the packs cannot drift apart.
//
// What the lessons leave out is left out on purpose. The story of the Holy
// Innocents is told to children only as the journey to safety in Egypt; what
// the feast remembers is one sentence for the adult, in "Good to know".
// St. Stephen's death is one plain sentence, with nothing of how. The wise men
// are not counted or called kings in the telling, and the stable and its
// animals are named as tradition, because the Bible does not give them.

const lent = require("./kids-pack-lent.js");

module.exports = {
  slug: "christmas-season",
  file: "Christmas-Season-Pack.pdf",
  title: "Christmas Season",
  subtitle: "Seven songs, lessons and coloring pages from Christmas Day to the Baptism of the Lord",
  reviewed: true,
  draft: lent.draft,
  // The year each season begins in. Christmas runs on into January, so the
  // table's columns are headed 2026–27, 2027–28 and 2028–29.
  years: [2026, 2027, 2028],
  seasons: ["Christmas"],
  season: "Christmas",
  // Most of these days are fixed dates, so the table gives the day of the week.
  weekdays: true,
  // "MM-DD" is a day in the year of Christmas Day and "MM-DD+1" a day in the
  // January after it. The Holy Family, the Epiphany where it is kept on a
  // Sunday and the Baptism of the Lord move with the day of the week: their
  // rules are in scripts/build-kids-pack.js. Both calendars are shown, the
  // Epiphany on January 6 and on a Sunday, because parishes differ.
  dates: [["Christmas", "12-25"], ["St. Stephen", "12-26"], ["Holy Family", "holy-family"], ["Holy Innocents", "12-28"],
    ["Mary, Mother of God", "01-01+1"], ["Epiphany (January 6)", "01-06+1"], ["Epiphany, where it is kept on Sunday", "epiphany-sunday"],
    ["Baptism of the Lord", "baptism"], ["Baptism of the Lord, where Epiphany is kept on Sunday", "baptism-sunday-epiphany"]],
  datesNote: "The Epiphany is January 6. Many places, the United States among them, keep it on a Sunday instead, and then the Baptism of the Lord can fall on a Monday. In 2027, December 26 is a Sunday, so the Holy Family is kept that day in place of St. Stephen. Parishes and countries differ, so check your parish calendar.",
  // The page to color at the back: the twelve days from Christmas Day to
  // January 5, four big steps to a row, each with its date (`firstDay`), and
  // the Epiphany as the star. The marked steps are the songs' fixed days.
  path: {
    title: "My twelve days of Christmas",
    text: "Christmas is more than one day. Start at step 1 on Christmas Day, December 25. Each day, do one small thing and color a step: one color for each kind. Missed a day? Just go on from today. The steps with two rings are days we sing about: Christmas (1), St. Stephen (2), the Holy Innocents (4) and Mary, Mother of God (8). Step 12 is January 5. The star is the Epiphany, January 6, which many parishes keep on a Sunday close by. The Christmas season goes on until the Baptism of the Lord.",
    key: ["Sing", "Help", "Welcome"],
    firstDay: "12-25",
    steps: 12, perRow: 4, gap: 193.3, r: 42, rowGap: 180, road: 100, size: 32,
    end: "Epiphany!", starR: 92, starInner: 0.68, marks: [1, 2, 4, 8]
  },
  // Nine days in the table and a note under it, where the Lent pack has eight
  // days: the rows of the leading page (the second page) sit a little closer.
  css: ".page:nth-child(2) th,.page:nth-child(2) td{padding-top:2.5px;padding-bottom:2.5px}\n.page:nth-child(2) .sec{margin-bottom:10px}\n",

  lessons: [
    {
      slug: "christmas",
      ref: "Luke 2:1–20",
      tell: "Mary and Joseph traveled to the town of Bethlehem, and there Mary’s baby, Jesus, was born. She wrapped him snugly and laid him in a manger, a box that holds hay for animals, because there was no room where travelers stayed. That night an angel came to shepherds in the fields and told them not to be afraid: a Savior was born, happy news for everyone! Then many angels praised God. The shepherds hurried to Bethlehem and found the baby lying in the manger.",
      talk: ["How do you think the shepherds felt when they found the baby?", "Why do you think God came to us as a tiny baby?", "What would you like to say or sing to baby Jesus?"],
      make: {
        title: "A manger with hay",
        need: "Paper, crayons, glue, yellow paper",
        steps: ["Draw a manger: a box on crossed legs.", "Tear yellow paper into strips and glue them on for hay.", "Draw baby Jesus on a small piece of paper and glue him in the hay."]
      },
      pray: "God, thank you for coming close to us as a tiny baby. Welcome, Jesus! Help us to share your love with everyone, as the shepherds shared the happy news. Amen.",
      know: "Christmas is a season, not one day: it lasts from Christmas Day to the Baptism of the Lord. Its color is white, and gold may also be used. Luke tells of a manger. The stable and the animals in the song come from tradition. This season is hard for some children, and families keep it in many ways. Ask about the story and about Jesus, not about presents or what anyone did at home. A child with no Nativity scene at home can sing to the one on the coloring page."
    },
    {
      slug: "st-stephen",
      // The color of the day, where it is not the season's white and gold:
      // these three pages are printed in it. It has to agree with the color
      // the song's own "feast" names in kids/songs.json.
      color: "red",
      ref: "Acts 6:1–8; Acts 7:54–60",
      tell: "Many years after the first Christmas, more and more people were following Jesus. Some people in need were being left out when the food was shared each day. So the leaders asked everyone to choose seven helpers, to make sure that no one went hungry. One was Stephen, who trusted God with his whole heart. Stephen also spoke bravely about Jesus. Some people grew very angry and hurt him. Stephen asked God to forgive them. He died for his faith in Jesus.",
      talk: ["How did Stephen help the people who were left out?", "When do you need to be brave?", "Who could you help this week without being asked?"],
      make: {
        title: "A basket to share",
        need: "Paper, crayons, scissors, glue",
        steps: ["Draw a big basket on a sheet of paper.", "Cut out paper loaves. An adult can cut for the youngest. On each one, draw or write a way to help someone.", "Glue the loaves in the basket. Choose one to do today."]
      },
      pray: "Jesus, thank you for Saint Stephen, who was brave and kind. Help us to notice who is left out and to share what we have. Make us quick to forgive. Amen.",
      know: "Stephen is honored as the first martyr: the first follower of Jesus to die for his faith. His day is December 26. Its color is red. Children do not need to hear how he died, so tell the story with the words on this page. The song is about his courage and his care for people in need. Forgiving never means keeping a secret or putting up with being hurt: a child can forgive and still tell a trusted adult."
    },
    {
      slug: "holy-family",
      ref: "Luke 2:39–40; Luke 2:51–52",
      tell: "Mary and Joseph took the child Jesus home to the town of Nazareth. There Jesus grew, as every child grows. His body grew strong, his mind grew wise, and God was always close to him. Jesus listened to Mary and Joseph and did as they asked. Mary remembered all that happened and kept it in her heart. Year by year Jesus grew taller and wiser. God loved him, and the people around him loved him too.",
      talk: ["What do you think Jesus did to help at home in Nazareth?", "What helps you to grow strong and wise?", "How can we love and help each other in this group?"],
      make: {
        title: "A chain of helping",
        need: "Paper strips, crayons, tape",
        steps: ["Give each child two or three paper strips.", "On each strip, draw or write one way to love or help someone.", "Tape the strips into loops, joined in one long chain, and hang it up."]
      },
      pray: "God, thank you for Jesus, Mary and Joseph, and for the people who take care of us. Help us to love and help one another, and to grow strong and wise like Jesus. Amen.",
      know: "The Holy Family is kept on the Sunday after Christmas, or on December 30 in a year when Christmas Day is a Sunday. Its color is white. Children live in many kinds of families and homes, and all are welcome here. Do not ask children to describe, draw or count their family or their home. Say “the people who take care of you.” In the song, let “family” mean this group too, and “home” any place where a child helps. Holding hands and hugging are always a child’s choice."
    },
    {
      slug: "holy-innocents",
      color: "red",
      // For the children, only the journey to safety. Matthew 2:16–18 is
      // named in "Good to know", for the adult, and nowhere else. The day's
      // name is in front of the children (their coloring page and the path
      // page carry it), so "Good to know" also gives the adult words for a
      // child who asks who the Holy Innocents are, or why it was not safe.
      // Those words keep the rule of the telling, and which words to offer is
      // a pastoral judgment.
      ref: "Matthew 2:13–15",
      tell: "One night, God sent an angel to Joseph in a dream. The angel warned him that it was not safe to stay, and told him to take Mary and the child Jesus to the land of Egypt. Joseph got up right away. That very night he set out with Mary and Jesus, and he brought them safely to Egypt. They stayed there until it was safe to go home.",
      talk: ["How did Joseph take care of Mary and Jesus?", "Who is a safe grown-up you can talk to?", "How can we help each other to feel safe and welcome here?"],
      make: {
        title: "A thank-you card",
        need: "Paper, crayons",
        steps: ["Fold a sheet of paper in half to make a card.", "On the front, draw a heart or a shining star.", "Inside, draw or write a thank-you for a grown-up who is kind to you. Give it to them when you can."]
      },
      pray: "God, you watched over Jesus, Mary and Joseph on their journey. Watch over every child today. Thank you for the grown-ups who care for us. Jesus, keep all children safe. Amen.",
      know: "This feast remembers the young children of Bethlehem who were killed by order of King Herod (Matthew 2:16–18); young children do not need the details, so tell only the journey to safety, with the words on this page. Its color is red. The song is gentle on purpose: it is about being safe and loved. If a child asks who the Holy Innocents are, or why it was not safe, “They are children God loves. God kept Jesus safe, and today we pray for every child” is enough. When you talk about safe grown-ups, add this: if one grown-up does not help, tell another. If a child tells you about being hurt or unsafe, follow “Taking care of the children” on page 2."
    },
    {
      slug: "mary-mother-of-god",
      ref: "Luke 2:16–21",
      tell: "The shepherds hurried to Bethlehem and found Mary and Joseph, and the baby lying in the manger. They shared the angel’s news about the baby, and everyone who listened was filled with wonder. Mary did not want to forget a word of it. She kept it safe in her heart. The shepherds went back, praising God. On his eighth day, the baby was named Jesus. The angel had told Mary this name before he was born.",
      talk: ["What do you think Mary remembered about that night?", "What is one good thing you want to keep in your heart?", "What is one hope you have for the new year?"],
      make: {
        title: "A heart to keep",
        need: "Paper, scissors, crayons",
        steps: ["Cut out a big paper heart. An adult can cut for the youngest.", "On one side, draw something good you want to remember, as Mary did.", "On the other side, draw or write one hope for the new year. Keep the heart where you will see it."]
      },
      pray: "Jesus, be close to us all through the new year. Help us to keep good things in our hearts, as Mary did. Mary, Mother of God, pray for us. Amen.",
      know: "January 1 is the eighth day of Christmas, counting Christmas Day as the first, and the day of Mary, the Mother of God. Its color is white. We call Mary the Mother of God because Jesus, her son, is truly God and truly human. In the Kid Moment each child calls out a hope. A child may pass, and no hope is too small or too serious to say."
    },
    {
      slug: "epiphany",
      ref: "Matthew 2:1–12",
      tell: "After Jesus was born in Bethlehem, wise men came from far away in the east. They had seen a star rise in the sky, and they were looking for the newborn king. The star led them to the house where the child was, and their hearts were full of joy. Inside they found the child with Mary, his mother. They knelt and gave him gifts: gold, frankincense and myrrh. Then a dream told them to go home by a different road.",
      talk: ["Why do you think the wise men traveled so far?", "What gift would you bring to Jesus?", "How can we welcome someone who is new?"],
      make: {
        // The blessing is written with the year around the letters. The example
        // is the first Epiphany in the table, January 2027, and its spaces are
        // no-break spaces (\u00a0) so that it stays on one line.
        title: "A blessing for the door",
        need: "Paper strips, crayons, tape",
        steps: ["Write 20\u00a0+\u00a0C\u00a0+\u00a0M\u00a0+\u00a0B\u00a0+\u00a027 on a strip of paper. The numbers at the two ends are the year, so in 2028 end with 28.", "Decorate the strip with stars.", "At home, tape it by a door with a grown-up and say: “Christ, bless this house.”"]
      },
      pray: "Jesus, light of the world, you came for everyone, from every land. Thank you for the star that led the wise men to you. Bless every home and every door, and help us to welcome everyone. Amen.",
      know: "The Epiphany is January 6, and many places keep it on a Sunday: see page 2. Its color is white. Matthew does not say how many wise men came, or that they were kings. He names three gifts, so tradition counts three, as the song does, and calls them Caspar, Melchior and Balthasar. C, M and B stand for those names and for the Latin “Christus mansionem benedicat”: may Christ bless this house."
    },
    {
      slug: "baptism-of-the-lord",
      ref: "Matthew 3:13–17",
      tell: "When Jesus was grown up, he went to the Jordan River, where a man named John was baptizing people. Jesus asked John to baptize him. John was surprised: he thought Jesus should be the one to baptize him! But Jesus said it was the right thing to do, so John baptized him. As Jesus stepped out of the river, heaven opened above him, and the Holy Spirit came to him like a dove. A voice from heaven said that Jesus was God’s beloved Son, and that God was pleased with him.",
      talk: ["Why do you think John was surprised?", "What do you like about water?", "God called Jesus his beloved Son. How does it feel to hear that you are loved?"],
      make: {
        title: "A river of names",
        need: "A long strip of blue paper, white paper for the drops, scissors, crayons, tape",
        steps: ["Cut out a paper water drop for each child. An adult can cut for the youngest.", "Put your name on your drop and color it.", "Tape every drop onto the paper river and read out the names. God loves each one."]
      },
      pray: "God, you called Jesus your beloved Son. You know each of us by name, and you love us. Thank you for water and for the gift of baptism. Keep us close to you always. Amen.",
      know: "The Baptism of the Lord is the last day of the Christmas season, and its color is white. Some children in your group may not be baptized, and some will not know. Do not ask who is, and never sort the group: God loves every child, and every child is welcome here. In the Kid Moment, give a turn to each child who wants one. Tell everyone that humming the chorus, or doing only the motions, is fine too. For “Try this today,” offer everyone a second choice: tell a grown-up the story of Jesus at the river. If a child asks about being baptized, be glad, and suggest they talk with the people who take care of them."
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
        "Christmas is more than one day. It is a season that begins on Christmas Day and lasts until the Baptism of the Lord in January. This year the children are learning it through short songs with hand motions, a story and something to make.",
        "You don’t need to know the songs, or anything special, to join in. If this season is a hard one for your family, do only what helps."
      ],
      listTitle: "Three small things to try at home",
      list: [
        ["Sing.", "Choose a carol to share as a family before a meal or at bedtime."],
        ["Help.", "Do one small job for someone before anyone asks."],
        ["Welcome.", "Say hello to someone new, or invite someone to play."]
      ],
      sing: "Sing with us",
      singText: "Every song is free to watch, with the words on screen. No sign-in and no ads:",
      fields: ["We meet on", "Please bring", "Questions? Contact"],
      bye: "With gratitude,"
    },
    {
      lang: "es",
      title: "El tiempo de Navidad",
      kicker: "Una nota para la casa",
      hello: "Queridas familias:",
      body: [
        "La Navidad es más que un solo día. Es un tiempo que empieza el día de Navidad y dura hasta el Bautismo del Señor, en enero. Este año los niños lo están aprendiendo con canciones cortas con gestos, una historia y una manualidad.",
        "No hace falta saber las canciones, ni nada especial, para participar. Si este tiempo es difícil para su familia, hagan solo lo que les ayude."
      ],
      listTitle: "Tres cosas pequeñas para probar en casa",
      list: [
        ["Cantar.", "Elijan un villancico para compartir en familia antes de comer o al acostarse."],
        ["Ayudar.", "Hagan una pequeña tarea por alguien antes de que nadie se lo pida."],
        ["Acoger.", "Saluden a una persona nueva o inviten a alguien a jugar."]
      ],
      sing: "Canten con nosotros",
      singText: "Todas las canciones se pueden ver gratis, con la letra en pantalla, sin registro ni anuncios. Por ahora están en inglés:",
      fields: ["Nos reunimos", "Por favor, traigan", "¿Preguntas? Llamen o escriban a"],
      bye: "Con gratitud,"
    }
  ]
};
