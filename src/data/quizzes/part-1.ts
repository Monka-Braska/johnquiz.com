import { completeVerse, fib, match, mc, scriptureId, tf, whoSaid } from './helpers'

/* Old Testament, New Testament, Life of Jesus, The Apostles */

export const QUIZ_PART_1 = [
  // ---------------------------------------------------------------- Old Testament
  mc('ot-01', 'old-testament', 'beginner', 'Who led the Israelites out of Egypt?', ['Moses', 'Abraham', 'David', 'Joshua'], 0, 'God called Moses at the burning bush and used him to lead Israel out of bondage in Egypt.', 'Exodus 3:10'),
  mc('ot-02', 'old-testament', 'beginner', 'How many days and nights did it rain during the flood in Noah’s day?', ['40', '7', '12', '100'], 0, 'The rain fell for forty days and forty nights, and the waters prevailed upon the earth a hundred and fifty days.', 'Genesis 7:12'),
  tf('ot-03', 'old-testament', 'beginner', 'David defeated Goliath with a stone from his sling.', true, 'David struck the Philistine in the forehead with a stone and he fell to the earth.', '1 Samuel 17:49'),
  mc('ot-04', 'old-testament', 'intermediate', 'Which prophet was swallowed by a great fish after fleeing from God?', ['Jonah', 'Elijah', 'Elisha', 'Amos'], 0, 'Jonah fled toward Tarshish instead of going to Nineveh, and the Lord prepared a great fish to swallow him.', 'Jonah 1:17'),
  fib('ot-05', 'old-testament', 'beginner', 'The first book of the Bible is ____.', 'Genesis', ['genesis'], 'Genesis means “beginning” and opens with God creating the heavens and the earth.', 'Genesis 1:1'),
  scriptureId('ot-06', 'old-testament', 'intermediate', 'In which passage do we read, “The LORD is my shepherd; I shall not want”?', ['Psalm 23:1', 'Psalm 91:1', 'Isaiah 40:11', 'John 10:11'], 0, 'David’s shepherd psalm opens with this confession of trust in the Lord’s care.', 'Psalm 23:1'),
  mc('ot-07', 'old-testament', 'advanced', 'Who was the first king of Israel?', ['Saul', 'David', 'Solomon', 'Samuel'], 0, 'Samuel anointed Saul as the first king of Israel after the people asked for a king.', '1 Samuel 10:1'),
  mc('ot-08', 'old-testament', 'intermediate', 'Which three young men were thrown into the fiery furnace for refusing to bow to Nebuchadnezzar’s image?', ['Shadrach, Meshach, and Abednego', 'Hananiah, Mishael, and Azariah the priests', 'Daniel, Ezekiel, and Jeremiah', 'Mordecai, Nehemiah, and Ezra'], 0, 'Shadrach, Meshach, and Abednego told the king that they would not serve his gods, and God preserved them in the fire.', 'Daniel 3:16-18'),
  match('ot-09', 'old-testament', 'intermediate', 'Match each Old Testament person with their story.', [
    { left: 'Noah', right: 'Built an ark and entered the covenant of the rainbow' },
    { left: 'Joseph', right: 'Was sold into Egypt and later forgave his brothers' },
    { left: 'Ruth', right: 'Gleaned in the field of Boaz and became an ancestor of David' },
  ], 'Noah built the ark at God’s command (Genesis 6–9), Joseph was sold into Egypt and later saved his family (Genesis 37–45), and Ruth’s loyalty to Naomi led her to Boaz (Ruth 2).', 'Ruth 2:2'),
  mc('ot-10', 'old-testament', 'beginner', 'What did God make on the fourth day of creation?', ['The sun, the moon, and the stars', 'The fish and the birds', 'The dry land and plants', 'Adam and Eve'], 0, 'On the fourth day God made two great lights — the greater light to rule the day and the lesser light to rule the night — and the stars also.', 'Genesis 1:16'),

  // ---------------------------------------------------------------- New Testament
  mc('nt-01', 'new-testament', 'beginner', 'Which four books open the New Testament?', ['Matthew, Mark, Luke, and John', 'Acts, Romans, and the Corinthians', 'Genesis, Exodus, Leviticus, and Numbers', 'Hebrews, James, Peter, and Jude'], 0, 'The New Testament begins with four Gospel accounts of the life, death and resurrection of Jesus Christ.', 'Matthew 1:1'),
  mc('nt-02', 'new-testament', 'beginner', 'Which apostle wrote Romans, 1 and 2 Corinthians, and Galatians?', ['Paul', 'Peter', 'John', 'James'], 0, 'Paul, who called himself an apostle of Jesus Christ, wrote these letters to churches and individuals.', 'Romans 1:1'),
  tf('nt-03', 'new-testament', 'beginner', 'The New Testament contains 27 books.', true, 'The New Testament has 27 books, from Matthew through Revelation, all testifying to Christ and His church.', '2 Timothy 3:16'),
  mc('nt-04', 'new-testament', 'intermediate', 'On which island was the apostle John when he received the revelation of Jesus Christ?', ['Patmos', 'Crete', 'Cyprus', 'Malta'], 0, 'John writes that he was on the isle of Patmos for the word of God and the testimony of Jesus Christ.', 'Revelation 1:9'),
  scriptureId('nt-05', 'new-testament', 'beginner', 'Where do we find the verse “For God so loved the world, that he gave his only begotten Son”?', ['John 3:16', 'Romans 5:8', '1 John 4:9', 'Matthew 5:16'], 0, 'Jesus spoke these words to Nicodemus, a ruler of the Jews who came to Him by night.', 'John 3:16'),
  fib('nt-06', 'new-testament', 'beginner', 'The last book of the Bible is ____.', 'Revelation', ['revelation', 'the revelation', 'revelation of john'], 'Revelation closes the canon with the promise that Christ is coming quickly.', 'Revelation 1:1'),
  mc('nt-07', 'new-testament', 'intermediate', 'Who was the first Christian martyr, stoned for his testimony about Jesus?', ['Stephen', 'James', 'Philip', 'Barnabas'], 0, 'Stephen, full of faith and the Holy Spirit, was stoned after he preached Christ to the council, and he prayed for those who killed him.', 'Acts 7:59-60'),
  match('nt-08', 'new-testament', 'advanced', 'Match each New Testament letter with what it is especially known for.', [
    { left: 'Philippians', right: 'A thank-you letter to a church that supported Paul generously' },
    { left: 'Philemon', right: 'A personal appeal concerning Onesimus, a runaway slave' },
    { left: 'Hebrews', right: 'Exalts Christ as our great High Priest' },
  ], 'Philippians thanks the church for their partnership in the gospel (Philippians 4:15-16), Philemon appeals for the reception of Onesimus (Philemon 1:10-16), and Hebrews presents Jesus as the great High Priest (Hebrews 4:14-16).', 'Hebrews 4:14'),
  mc('nt-09', 'new-testament', 'intermediate', 'Which New Testament book records the early church’s growth from Jerusalem to Rome?', ['Acts', 'Romans', 'Ephesians', 'James'], 0, 'The Acts of the Apostles continues Luke’s Gospel and traces the mission of the church empowered by the Holy Spirit.', 'Acts 1:8'),

  // ---------------------------------------------------------------- Life of Jesus
  mc('jesus-01', 'life-of-jesus', 'beginner', 'In which town was Jesus born?', ['Bethlehem', 'Nazareth', 'Capernaum', 'Jerusalem'], 0, 'Mary gave birth to Jesus in Bethlehem of Judaea, fulfilling the prophecy of Micah.', 'Matthew 2:1'),
  mc('jesus-02', 'life-of-jesus', 'beginner', 'Who baptized Jesus in the river Jordan?', ['John the Baptist', 'Peter', 'Zechariah', 'Simeon'], 0, 'Jesus came from Galilee to Jordan to be baptized by John, and the Spirit descended like a dove.', 'Matthew 3:13-17'),
  mc('jesus-03', 'life-of-jesus', 'beginner', 'What was the first miracle Jesus performed according to John’s Gospel?', ['Turning water into wine at Cana', 'Healing a blind man', 'Walking on the sea', 'Feeding five thousand people'], 0, 'At a wedding in Cana of Galilee, Jesus turned water into wine, the beginning of miracles in John’s Gospel.', 'John 2:11'),
  tf('jesus-04', 'life-of-jesus', 'beginner', 'Jesus raised Lazarus after Lazarus had been dead four days.', true, 'Martha said, “Lord, by this time he stinketh: for he hath been dead four days.” Jesus still called Lazarus forth from the tomb.', 'John 11:39-44'),
  mc('jesus-05', 'life-of-jesus', 'beginner', 'How many disciples did Jesus choose to be His apostles?', ['12', '7', '40', '70'], 0, 'Jesus called His disciples and chose twelve of them, whom He also named apostles.', 'Luke 6:13'),
  whoSaid('jesus-06', 'life-of-jesus', 'intermediate', 'Who said to Jesus, “Thou art the Christ, the Son of the living God”?', ['Peter', 'John', 'Thomas', 'Judas'], 0, 'Peter confessed Jesus as the Christ at Caesarea Philippi, and Jesus called this confession a revelation from the Father.', 'Matthew 16:16'),
  mc('jesus-07', 'life-of-jesus', 'advanced', 'To which disciple did Jesus say, “I am the way, the truth, and the life: no man cometh unto the Father, but by me”?', ['Thomas', 'Peter', 'Philip', 'Judas Iscariot'], 0, 'Thomas asked how the disciples could know the way, and Jesus answered that He Himself is the way to the Father.', 'John 14:5-6'),
  match('jesus-08', 'life-of-jesus', 'intermediate', 'Match each person with the miracle Jesus performed for them.', [
    { left: 'Bartimaeus', right: 'A blind beggar who received his sight' },
    { left: 'Jairus’ daughter', right: 'A young girl raised from the dead' },
    { left: 'Malchus', right: 'A servant whose ear was healed in Gethsemane' },
  ], 'Bartimaeus cried out to Jesus and received his sight (Mark 10:46-52), Jesus raised the daughter of Jairus (Mark 5:41-42), and Jesus healed the ear of Malchus after Peter struck him (Luke 22:50-51).', 'Mark 10:52'),
  tf('jesus-09', 'life-of-jesus', 'intermediate', 'Jesus fasted forty days and forty nights in the wilderness before being tempted by the devil.', true, 'After His baptism, Jesus was led by the Spirit into the wilderness, where He fasted forty days and forty nights and overcame temptation with Scripture.', 'Matthew 4:1-4'),

  // ---------------------------------------------------------------- The Apostles
  mc('apostles-01', 'apostles', 'beginner', 'Which apostle betrayed Jesus for thirty pieces of silver?', ['Judas Iscariot', 'Peter', 'Thomas', 'James'], 0, 'Judas Iscariot went to the chief priests and covenanted with them for thirty pieces of silver to betray Jesus.', 'Matthew 26:14-16'),
  mc('apostles-02', 'apostles', 'beginner', 'Which apostle denied Jesus three times before the rooster crowed?', ['Peter', 'John', 'Andrew', 'Matthew'], 0, 'Peter denied his Lord three times, and immediately the rooster crowed, just as Jesus had foretold.', 'Matthew 26:75'),
  mc('apostles-03', 'apostles', 'beginner', 'Which apostle worked as a tax collector before following Jesus?', ['Matthew', 'Peter', 'Nathanael', 'Philip'], 0, 'Jesus saw Matthew sitting at the receipt of custom and said, “Follow me,” and Matthew rose and followed Him.', 'Matthew 9:9'),
  tf('apostles-04', 'apostles', 'beginner', 'Thomas is often called “Doubting Thomas” because he did not believe in the resurrection until he saw the risen Jesus.', true, 'Thomas said he would not believe unless he saw the print of the nails, and eight days later Jesus invited him to believe.', 'John 20:24-29'),
  mc('apostles-05', 'apostles', 'intermediate', 'Who was chosen to take the place of Judas Iscariot among the twelve apostles?', ['Matthias', 'Barnabas', 'Stephen', 'Silas'], 0, 'The disciples prayed and cast lots between two witnesses, and the lot fell upon Matthias.', 'Acts 1:26'),
  whoSaid('apostles-06', 'apostles', 'intermediate', 'Which apostle exclaimed “My Lord and my God!” when he saw the risen Jesus?', ['Thomas', 'Peter', 'John', 'Nathanael'], 0, 'When Jesus showed Thomas His hands and side, Thomas answered with this great confession of faith.', 'John 20:28'),
  mc('apostles-07', 'apostles', 'advanced', 'Which apostle was stoned at Lystra, dragged out of the city, and then rose up and continued his mission?', ['Paul', 'Barnabas', 'Silas', 'Timothy'], 0, 'The crowd at Lystra stoned Paul and supposed he was dead, but he rose up and went back into the city the next day.', 'Acts 14:19-20'),
  match('apostles-08', 'apostles', 'intermediate', 'Match each early church leader with a role the New Testament describes.', [
    { left: 'Peter', right: 'Preached the gospel at Pentecost' },
    { left: 'Paul', right: 'Called to be the apostle to the Gentiles' },
    { left: 'Barnabas', right: 'Nicknamed “the son of consolation”' },
  ], 'Peter preached at Pentecost (Acts 2:14), Paul described his commission to the Gentiles (Romans 11:13), and the apostles called Barnabas “the son of consolation” (Acts 4:36).', 'Acts 4:36'),
]
