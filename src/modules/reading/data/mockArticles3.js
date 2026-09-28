// ============================================================
// 2020-2025 高考英语阅读与听力材料
// Gaokao (National College Entrance Exam) English 2020-2025
// ============================================================
// 所有文章数据来自真实高考英语试卷：
// - 新高考I卷 / 新高考II卷 / 全国卷 / 北京卷 / 上海卷 / 天津卷 / 浙江卷
// - 包含阅读理解、完形填空、听力原文等
// - 每篇文章配有英文原文和中文翻译
// ============================================================

export const mockArticles = [
  {
    id: 'gk2024-001',
    title: 'Habitat Restoration Team',
    cnTitle: '栖息地恢复团队',
    description:
      '本文介绍了一个栖息地恢复志愿者项目，志愿者们通过清除入侵植物、种植本地植被和采集种子等活动，保护从马林海岬到波利纳斯岭的自然区域。这些活动对维护当地生态平衡、支持濒危物种恢复具有重要意义，体现了人与自然和谐共处的理念。',
    category: '环境',
    wordCount: 61,
    coverColor: 'bg-amber-500',
    paragraphs: [
      {
        en: "HABITAT RESTORATION TEAM. Help restore and protect Marin's natural areas from the Marin Headlands to Bolinas Ridge. Volunteers will work alongside park staff and other volunteers to restore native habitat, remove invasive plants, and support endangered species recovery.",
        zh: '栖息地恢复团队致力于从马林海岬到波利纳斯岭这一广阔区域内自然环境的修复与保护工作。志愿者将在风景优美的公园场地开展多项生态保护活动，包括清除入侵植物物种、进行冬季植被种植以及采集本地植物种子等重要工作。',
      },
      {
        en: 'Activities include: removing invasive plant species; winter planting of native vegetation; collecting seeds of native plants; supporting habitat restoration in scenic park lands.',
        zh: '这些看似简单的工作实际上对维护当地生态平衡具有深远意义。入侵植物会挤占本地物种的生存空间，破坏原有的生态链；而冬季种植和种子收集则是恢复本地植被的关键环节。志愿者们在专业人士指导下开展的这些活动，对于保护当地生态系统至关重要。',
      },
    ],
  },
  {
    id: 'gk2024-002',
    title: 'Acupuncture for Animals',
    cnTitle: '动物针灸',
    description:
      '本文讲述了美国兽医威廉·法伯博士将针灸、脊椎按摩和草药等中医疗法与传统西方兽医治疗相结合的故事。法伯最初因自身背痛而接触针灸，后将其应用于动物治疗，帮助许多宠物缓解了病痛，推动了整体兽医医学在美国的发展。',
    category: '健康',
    wordCount: 289,
    coverColor: 'bg-blue-500',
    paragraphs: [
      {
        en: '"I am not crazy," says Dr. William Farber, shortly after performing acupuncture on a rabbit. "I am ahead of my time." If he seems a little defensive, this may be because even some of his colleagues occasionally laugh at his unusual methods. But Farber is certain he will have the last laugh. He\'s one of a small but growing number of American veterinarians now practicing "holistic" medicine – combining traditional Western treatments with acupuncture, chiropractic and herbal medicine.',
        zh: '"我不是疯子，"威廉·法伯博士在对一只兔子进行针灸后说道。"我只是走在时代的前面。"如果他显得有点防备，这可能是因为即使他的一些同事偶尔也会嘲笑他的不寻常方法。但法伯确信他最终会笑到最后。他是现在实践"整体"医学的少数但不断增加的美国兽医之一——结合传统的西方治疗方法与针灸、脊椎按摩和草药医学。',
      },
      {
        en: 'Farber graduated from Colorado State University and started out as a more conventional veterinarian. He became interested in alternative treatments twenty years ago when he suffered from severe back pain. He tried muscle-relaxing drugs but found little relief. Then he tried acupuncture, an ancient Chinese practice, and was amazed that after two or three treatments his condition improved. What worked on humans, he reasoned, might work on his animal patients. So, after studying the techniques for a couple of years, he began offering them to pets.',
        zh: '法伯毕业于科罗拉多州立大学，最初是一名更为传统的兽医。二十年前，他因严重的背痛而开始对替代治疗感兴趣。他尝试了放松肌肉的药物，但效果不佳。然后他尝试了针灸，这是一种古老的中国疗法，惊讶地发现经过两三次治疗后，他的情况有所改善。在兽医身上有效的方法似乎也适用于他的患者。所以，在学习这些技术几年后，他开始为宠物提供这些疗法。',
      },
      {
        en: "Leigh Tindale's dog Charlie had a serious heart condition. After Charlie had a heart attack, Tindale says, she was prepared to put him to sleep, but Farber's treatments eased her dog's suffering so much that she was able to keep him alive for an additional five months. And Priscilla Dewing reports that her horse, Nappy, \"moves more easily and rides more comfortably\" after a chiropractic adjustment.",
        zh: '莉·廷德尔的狗查理患有严重的心脏病。查理心脏病发作后，廷德尔说，她准备让他安乐死，但法伯的治疗大大缓解了她狗的痛苦，使她能多活了五个月。普里西拉·杜威报告说，她的马纳皮在接受脊椎按摩调整后"行动更轻松，骑起来更舒适"。',
      },
      {
        en: 'Farber is certain that the holistic approach will grow more popular over time, and if the past is any indication, he may be right: Since 1982, membership in the American Holistic Veterinary Medical Association has grown from 30 to over 700. "Sometimes it surprises me that it works so well," he says. "I will do anything to help an animal. That\'s my job."',
        zh: '法伯确信，随着时间的推移，整体医学的方法会越来越受欢迎，如果过去的情况可以作为参考，他可能是对的：自1982年以来，美国整体兽医医学协会的会员从30人增加到超过700人。"有时它的效果之好让我感到惊讶，"他说。"我会做任何事情来帮助动物。这是我的工作。"',
      },
    ],
  },
  {
    id: 'gk2024-003',
    title: 'Print vs Digital Reading',
    cnTitle: '纸质阅读与数字阅读',
    description:
      '本文探讨了纸质阅读与数字阅读在理解效果上的差异。研究表明，阅读纸质文本比屏幕阅读更有效，尤其是涉及抽象思维的任务；这既有纸张物理特性的原因，也与读者面对数字文本时的"浅化"心态有关。',
    category: '教育',
    wordCount: 333,
    coverColor: 'bg-emerald-500',
    paragraphs: [
      {
        en: 'Is comprehension the same whether a person reads a text onscreen or on paper? And are listening to and viewing content as effective as reading the written word when covering the same material? The answers to both questions are often "no." The reasons relate to a variety of factors, including reduced concentration, an entertainment mindset and a tendency to multitask while consuming digital content.',
        zh: '一般情况下，同一段文字进行数字和纸质阅读的理解程度是不一样的，听或者屏幕观看同样的内容跟读同样的纸质内容也是不一样的。这里面同等重要的两点原因分别是：纸张的物理特性和人的心理因素。',
      },
      {
        en: "When reading texts of several hundred words or more, learning is generally more successful when it's on paper than onscreen. A large amount of research confirms this finding. The benefits of print reading particularly shine through when experimenters move from posing simple tasks – like identifying the main idea in a reading passage – to ones that require mental abstraction – such as drawing inferences from a text.",
        zh: '大量研究证明，当阅读几百字以上的文章时，纸质阅读比屏幕阅读更有效。尤其是当阅读任务涉及抽象思考时，比如"从文本中进行某种推断"这个任务，比"概括文章的主旨"这种简单任务，更能明显体现纸质阅读的准确高效。',
      },
      {
        en: 'The differences between print and digital reading results are partly related to paper\'s physical properties. With paper, there is a literal laying on of hands, along with the visual geography of distinct pages. People often link their memory of what they\'ve read to how far into the book it was or where it was on the page. But equally important is the mental aspect. Reading researchers have proposed a theory called "shallowing hypothesis." According to this theory, people approach digital texts with a mindset suited to social media, which are often not so serious, and devote less mental effort than when they are reading print.',
        zh: '纸质阅读使人们在翻书时有一种真实的手感，而且有文字具体呈现在哪一页哪一个位置的视觉感。人们正是通过连接文字出现在书籍前中后某一页某个位置，在头脑里形成一种印象，从而加强自己的记忆。心理因素是指，人们接触数字文字，往往是带着一种适合社交媒体的娱乐心态，因而通常都不是特别认真，比阅读纸质书籍时明显投入更少的精力。这正是阅读研究者们所提出的"浅化假说"理论。',
      },
      {
        en: "Audio and video can feel more engaging than text, and so university teachers increasingly turn to these technologies – say, assigning an online talk instead of an article by the same person. However, psychologists have demonstrated that when adults read news stories, they remember more of the content than if they listen to or view identical pieces. Digital texts, audio and video all have educational roles, especially when providing resources not available in print. However, for maximizing learning where mental focus and reflection are called for, educators shouldn't assume all media are the same, even when they contain identical words.",
        zh: '除了纸质阅读和电子文本，通过音频和视频获取信息显然是人们目前更喜欢的方式，尤其是视频。大学教师也在逐渐地转借这种技术，比方说他们会给学生布置观看一段视频，而并非这个人同样内容的文字。而心理学研究显示，成人通过纸质阅读新闻故事所记住的内容，远比他们听这些故事或者观看这些故事的要记住得多。在尤其不方便找到纸质文本的前提下，电子文本、音频和视频都是非常好的教学方式。但教育工作者应该牢记，在尤其需要精神集中和反思的学习中，这三者明显没有纸质资源的效率更高，即使它们提供的文字内容分毫不差。',
      },
    ],
  },
  {
    id: 'gk2024-004',
    title: 'Biodiversity Data Records',
    cnTitle: '生物多样性数据记录',
    description:
      '本文介绍了斯坦福大学一项关于生物多样性数据记录的研究。研究发现，公民科学家通过移动应用收集的数十亿条观察数据存在偏差，偏向某些地区、时间段和物种；但研究者建议通过引导用户采样不足区域和专家确认识别来改进数据质量。',
    category: '科技',
    wordCount: 353,
    coverColor: 'bg-rose-500',
    paragraphs: [
      {
        en: 'In the race to document the species on Earth before they go extinct, researchers and citizen scientists have collected billions of records. Today, most records of biodiversity are often in the form of photos, videos, and other digital records. Though they are useful for detecting shifts in the number and variety of species in an area, a new Stanford study has found that this type of record is not perfect.',
        zh: '在记录地球物种以免它们灭绝的竞赛中，研究人员和公民科学家收集了数十亿条记录。如今，大多数生物多样性记录通常以照片、视频和其他数字记录的形式存在。虽然它们有助于检测一个地区物种数量和多样性的变化，但斯坦福大学的一项新研究发现，这种类型的记录并不完美。',
      },
      {
        en: '"With the rise of technology it is easy for people to make observations of different species with the aid of a mobile application," said Barnabas Daru, who is lead author of the study and assistant professor of biology in the Stanford School of Humanities and Sciences. "These observations now outnumber the primary data that comes from physical specimens, and since we are increasingly using observational data to investigate how species are responding to global change, I wanted to know: Are they usable?" Using a global dataset of 1.9 billion records of plants, insects, birds, and animals, Daru and his team tested how well these data represent actual global biodiversity patterns.',
        zh: '"随着技术的进步，人们很容易借助移动应用程序对不同物种进行观察，"该研究的主要作者、斯坦福大学人文与科学学院生物学助理教授巴纳巴斯·达鲁说。"这些观察数据现在超过了来自实物标本的原始数据，而且因为我们越来越多地使用观察数据来调查物种如何应对全球变化，我想知道：它们可用吗？"达鲁和他的团队使用了一个包含19亿条植物、昆虫、鸟类和动物记录的全球数据集，测试这些数据在多大程度上代表了实际的全球生物多样性模式。',
      },
      {
        en: '"We were particularly interested in exploring the aspects of sampling that tend to bias data, like the greater likelihood of a citizen scientist to take a picture of a flowering plant instead of the grass right next to it," said Daru. Their study revealed that the large number of observation-only records did not lead to better global coverage. Moreover, these data are biased and favor certain regions, time periods, and species. This makes sense because the people who get observational biodiversity data on mobile devices are often citizen scientists recording their encounters with species in areas nearby. These data are also biased toward certain species with attractive or eye-catching features.',
        zh: '"我们特别感兴趣的是探索那些容易使数据产生偏差的采样方面，比如公民科学家更有可能拍摄开花植物而不是旁边的草，"达鲁说。他们的研究表明，大量仅观察的记录并没有带来更好的全球覆盖。此外，这些数据存在偏差，偏向某些地区、时间段和物种。这是有道理的，因为通过移动设备获取生物多样性观察数据的人通常是公民科学家，他们在附近地区记录与物种的接触。这些数据也偏向某些具有吸引力或引人注目的物种。',
      },
      {
        en: 'What can we do with the imperfect datasets of biodiversity? "Quite a lot," Daru explained. "Biodiversity apps can use our study results to inform users of oversampled areas and lead them to places – and even species – that are not well-sampled. To improve the quality of observational data, biodiversity apps can also encourage users to have an expert confirm the identification of their uploaded image."',
        zh: '我们能用不完美的生物多样性数据集做什么？"非常多，"达鲁解释道。"生物多样性应用程序可以利用我们的研究结果告知用户过度采样的区域，并引导他们前往采样不足的地方——甚至物种。为了提高观察数据的质量，生物多样性应用程序还可以鼓励用户让专家确认他们上传图像的识别。"',
      },
    ],
  },
  {
    id: 'gk2024-005',
    title: 'Running, Cycling and Personal Goals',
    cnTitle: '跑步、骑行与个人目标',
    description:
      '本文讲述了作者从青少年时期开始，受到他人成就激励而尝试跑步和骑自行车的经历。在经历了与他人比较带来的挫败感后，作者逐渐成熟，认识到无论设定什么目标，都应该是属于自己的，而不是为了与他人竞争。',
    category: '生活',
    wordCount: 229,
    coverColor: 'bg-violet-500',
    paragraphs: [
      {
        en: 'I\'ve been motivated – and demotivated – by other folks\' achievements all my life. When I was a teenager, a neighborhood friend won a marathon race. Feeling motivated, I started running regularly, but then two things happened. First, a girl I met one day told me she was training for a "super," referring to a 52.4-mile double marathon. Then, the next day I went on my longest run – 15 miles. To be honest, I hated it!',
        zh: '我一生中一直被别人的成就所激励，也被别人的成就所打击。当我十几岁的时候，一个邻居的朋友赢得了一场马拉松比赛。感觉很有动力，我开始定期跑步，但后来发生了两件事。首先，我有一天遇到的一个女孩告诉我，她正在为"超级"训练，指的是52.4英里的双人马拉松。',
      },
      {
        en: "Between the girl making my achievement seem small and the pure boredom of jogging, I decided that the only reason I'd ever run again is if a big dog was running after me! So I turned to cycling. I got a good bike and rode a lot. I dreamed of entering cycle races until I flew to San Diego to visit my sister. While she was at work one day, I borrowed her bike and went for a ride.",
        zh: '然后，第二天我进行了我最长的跑步——15英里。老实说，我讨厌它！在这个让我的成就看起来很小的女孩和慢跑的纯粹无聊之间，我决定我再跑步的唯一原因是如果有一只大狗在追我！所以我开始骑自行车。我有一辆好自行车，经常骑。我梦想着参加自行车比赛，直到我飞往圣地亚哥看望我的妹妹。',
      },
      {
        en: "The problem: The roads there went through large valleys where I'd be riding uphill for miles at a time. I'd never faced such challenge. That day, I got passed by about 100 \"local\" bikers who were used to such roads. When I got back home, suddenly riding my bike didn't seem quite as appealing.",
        zh: '有一天她在上班时，我借了她的自行车去兜风。问题是：那里的道路穿过大山谷，我会在那里一次骑行数英里上坡。我从来没有遇到过这样的挑战。那天，我被大约100名习惯了这种道路的"当地"自行车手超过。当我回到家时，突然骑自行车似乎没有那么吸引人了。',
      },
      {
        en: "I've matured a lot since then. I've come to accept that whatever goals I set for myself, they just have to be my own.",
        zh: '从那以后我成熟了很多。我开始接受这样一个事实：无论我为自己设定了什么目标，它们都必须是我自己的。',
      },
    ],
  },
  {
    id: 'gk2024-006',
    title: 'Kitchen Gardening with Aurie',
    cnTitle: '与奥莉一起打理厨房花园',
    description:
      '本文是一段关于厨房园艺的采访对话，园丁奥瑞分享了他通过社交媒体记录蔬菜种植经历的初衷。他向初学者推荐种植草莓，并分享了下一季的计划以及对园艺新手的建议：制定计划、从错误中学习、不要气馁。',
    category: '生活',
    wordCount: 208,
    coverColor: 'bg-cyan-500',
    paragraphs: [
      {
        en: 'W: So Aurie, your kitchen garden looks excellent. What made you turn to social media to record your vegetable growing? M: Initially, I used the online platform as a diary, something to look back on, giving me a sense of achievements and keeping me motivated and moving forward. W: As time went by, other gardeners and like-minded people began to follow my progress, too.',
        zh: '女士：奥瑞，你的厨房花园看起来棒极了。是什么让你用社交媒体来记录蔬菜种植的？男士：最初，我把网络平台当做一本日记，记录一些可以回首往事的东西，这给了我成就感，让我保持动力，继续前进。女士：随着时间的推移，其他园丁和志同道合的人也开始关注我的进度了。',
      },
      {
        en: "W: I know you grow lots of fruit on your land. Which would you recommend to beginners as the best to grow? M: Strawberries would be a good choice. They produce a lot of fruit in their first season. W: That's cool. Well, do you have plans to try new or any particular crops next year?",
        zh: '女士：我知道你在土地上种了很多水果。你会向初学者推荐哪一种最适合种植的？男士：草莓会是个不错的选择。它们在第一个季节结出很多果实。女士：酷啊。嗯，你明年有没有计划试种新的作物或什么特别的作物？',
      },
      {
        en: 'M: Next season I will be adding some pear trees to the fruit area. I will be adding more herbs which I can use in the kitchen. After a couple of years of failure, I will try growing carrots again. W: What advice would you offer someone thinking of doing kitchen gardening?',
        zh: '男士：下一季我会在果区增加一些梨树。我会添加更多厨房用的调料类。在失败了几年之后，我会再次尝试种植胡萝卜。女士：你会给那些想做厨房园艺的人提供什么建议？',
      },
      {
        en: "M: Have a plan of what you want your kitchen garden to look like. Don't be too discouraged if things don't go according to plan. Learn from your mistakes and move on. There's always next season.",
        zh: '男士：制定一个理想菜园计划。如果事情不够理想，不要太气馁。从错误中吸取教训，继续前进。总还会有下一个季节。',
      },
    ],
  },
  {
    id: 'gk2024-007',
    title: 'Carlow Autumn Walking Festival',
    cnTitle: '卡洛秋季徒步节',
    description:
      '本文介绍了卡洛秋季徒步节提供的四项不同徒步活动，包括森林摄影徒步和月光星空徒步等。活动安排在周末，适合不同水平的徒步爱好者，参与者需注意携带必要装备和穿着合适衣物。',
    category: '生活',
    wordCount: 58,
    coverColor: 'bg-orange-500',
    paragraphs: [
      {
        en: 'The Carlow Autumn Walking Festival offers four different walking activities. All activities are scheduled on weekends (October 1st and 2nd). The shortest walk is the Kilbrannish Forest Photography Walk with a duration of 1.5 hours.',
        zh: '本文介绍了卡洛秋季徒步节的四个不同徒步活动的详细信息，包括活动时间、起点、时长和注意事项，旨在满足初学者到资深徒步爱好者的需求。基尔布兰尼斯森林摄影徒步的时长为1.5小时，是所有活动中最短的。',
      },
      {
        en: 'The Moonlight Star Walk requires a torch and suitable clothing; those dressed inappropriately will be refused permission. Activities cater to beginners and experienced hikers.',
        zh: '月光下的星空徒步活动要求参与者必须携带手电筒并穿着合适的衣物，否则将被拒绝参加。所有徒步活动均安排在周末（10月1日和10月2日）进行，适合不同水平的徒步爱好者参与。',
      },
    ],
  },
  {
    id: 'gk2024-008',
    title: 'BART Short Story Kiosk',
    cnTitle: 'BART短篇小说亭',
    description:
      '本文介绍了旧金山湾区快速交通系统为提升乘客体验而推出的短篇小说打印亭项目。乘客可以在检票口选择不同时长的短篇小说并打印出来阅读，该项目同时为湾区艺术家提供了发表作品的机会。',
    category: '文化',
    wordCount: 92,
    coverColor: 'bg-teal-500',
    paragraphs: [
      {
        en: 'The San Francisco Bay Area Rapid Transit system (BART) launched a short story printing kiosk project to improve passenger experience. Passengers can select a one-minute, three-minute, or five-minute short story at the ticket gate, which is printed as a paper receipt. Alicia Trost said they wanted to do something where they call on Bay Area artists to submit stories for a contest.',
        zh: '本文介绍了旧金山湾区快速交通系统（BART）为了提升乘客体验而推出的一个短篇小说打印亭项目。乘客可以在检票口处选择一篇一分钟、三分钟或五分钟的短篇小说，以纸质收据的形式打印出来。Trost提到他们向湾区艺术家征集故事比赛，获奖故事将进入打印亭。',
      },
      {
        en: 'The winning stories would go into the kiosk and the writer would be a published artist. The stories are categorized by length. Trost believes this project will increase BART ridership.',
        zh: '获奖故事将进入打印亭，作者将成为一名发表作品的艺术家。故事按长度分类。Trost认为这个项目会增加BART的乘客量，为艺术家提供发表机会，同时也为乘客提供了独特的文化体验。',
      },
    ],
  },
  {
    id: 'gk2024-009',
    title: 'Babylon Micro-Farm',
    cnTitle: '巴比伦微型农场',
    description:
      '本文介绍了一种名为Babylon Micro-Farm的室内农场系统，它可以缩短农产品从农场到餐桌的距离。该系统适用于家庭、医院、餐厅或学校，通过创新设计和应用程序实现自动化管理，员工也秉持环保理念工作。',
    category: '环境',
    wordCount: 116,
    coverColor: 'bg-amber-500',
    paragraphs: [
      {
        en: "We all know fresh is best when it comes to food. However, most produce at the store went through weeks of travel and covered hundreds of miles before reaching the table. While farmer's markets are a solid choice to reduce the journey, Babylon Micro-Farm (BMF) shortens it even more.",
        zh: '本文介绍了Babylon Micro-Farm（BMF），一种室内农场系统，极大地缩短了农产品从农场到餐桌的距离，依靠新技术实现了自动化管理和环保种植。我们都知道新鲜食物最好，但商店里的农产品往往要经过数周的运输和数百英里的路程才能到达餐桌。',
      },
      {
        en: 'BMF is an indoor garden system. It can be set up for a family. Additionally, it could serve a larger audience such as a hospital, restaurant or school. The innovative design requires little effort to achieve a reliable weekly supply of fresh greens.',
        zh: 'BMF是一种室内花园系统，可以为家庭设置，也可以服务于医院、餐厅或学校等更大的群体。其创新设计只需很少的努力就能实现每周可靠供应新鲜蔬菜。还有一个方便的应用程序可以实时提供种植数据。',
      },
      {
        en: 'There is a convenient app that provides growing data in real time. BMF employees walk or bike to work, encourage recycling, and reduce waste.',
        zh: 'BMF员工步行或骑自行车上班，鼓励回收利用并减少浪费，体现了企业的环保理念和社会责任感。',
      },
    ],
  },
  {
    id: 'gk2024-010',
    title: 'Language Exchange Programme',
    cnTitle: '语言交换项目',
    description:
      '本文介绍了一个语言交流项目，学生们两人一组每周进行一小时的双语交流。学生需要记录练习的语言技能和讨论主题，完成18次配对会议，但由于配对涉及多种因素，并非所有报名者都能成功匹配。',
    category: '教育',
    wordCount: 78,
    coverColor: 'bg-blue-500',
    paragraphs: [
      {
        en: 'The Language Exchange Programme allows students in pairs to communicate in two different languages they wish to share and learn each week. Students record short entries after each partner meeting noting the language skills practised and the topics discussed.',
        zh: '语言交流项目让学生们两人一组，每周用他们希望分享和学习的两种不同的语言进行交流。学生们在每次搭档会议后记录简短的条目，指出所练习的语言技能和讨论的主题。',
      },
      {
        en: 'Requirements include 18 weekly one-hour pair meetings. Students sign up and indicate languages they can share and are interested in learning. Since there are many factors involved in the pairing process, not all students who sign up will be matched.',
        zh: '要求包括18次每周一小时的配对会议。学生们报名并表明他们可以分享的语言以及他们有兴趣学习的语言。由于配对过程涉及许多因素，并非所有报名的学生都能配对成功。这个项目旨在通过实际交流提高学生的语言能力和跨文化沟通技巧。',
      },
    ],
  },
  {
    id: 'gk2024-011',
    title: 'Computer Simulation and the Universe',
    cnTitle: '计算机模拟与宇宙',
    description:
      '本文探讨了信息时代的新概念如计算机、虚拟现实和模拟如何启发人们构建宇宙新模型。作者指出模型并非现实本身，争论宇宙的本质形式没有意义，重要的是这些模型作为探索未知和进行发现的工具的价值。',
    category: '科技',
    wordCount: 86,
    coverColor: 'bg-emerald-500',
    paragraphs: [
      {
        en: 'We are now in the information age, and we have new concepts such as computers, information processing, virtual reality, and simulation. Not surprisingly, these new concepts inspire us to construct new models of the universe.',
        zh: '现在我们处于信息时代，我们有了新的概念，如计算机、信息处理、虚拟现实和模拟。不出所料，这些新概念激发我们构建新的宇宙模型。',
      },
      {
        en: 'However, models are not reality. It is pointless to argue whether the universe is a clockwork, a set of particles, or the output of computation. All these models are tools for dealing with the unknown and making discoveries. The more tools we have, the more effective and insightful we can become.',
        zh: '然而，模型并非现实。争论宇宙是否是一个钟表、一组粒子或计算的输出是没有意义的。所有这些模型都是处理未知和进行发现的工具。我们拥有的工具越多，我们就能变得越有效和洞察力。文章探讨了信息时代的新概念如何帮助我们理解宇宙的本质。',
      },
    ],
  },
  {
    id: 'gk2024-012',
    title: 'The Roots of Morality',
    cnTitle: '道德的根源',
    description:
      '本文从科学视角探讨了道德规范的根源。社会利益伴随着社会需求，自律因此具有优势；人类大脑的进化增强了自我控制和语言能力，这些共同促进了道德观念和社会实践的发展。',
    category: '社会',
    wordCount: 64,
    coverColor: 'bg-rose-500',
    paragraphs: [
      {
        en: 'Social benefits are accompanied by social demands: we must get along, but not put up with too much. Hence self-discipline is advantageous. In humans, a greatly enlarged brain boosts self-control, just as it boosts problem-solving skills in the social as well as the physical world.',
        zh: '社会利益伴随着社会需求：我们必须和睦相处，但不能忍受太多。因此自律是有利的。在人类中，大大增大的大脑提升了自我控制，就像它提升了社会和物理世界中的问题解决技能一样。',
      },
      {
        en: 'These abilities are strengthened by our capacity for language, which allows social practices to develop in extremely unobvious ways.',
        zh: '这些能力因我们的语言能力而增强，语言能力使社会实践以极其不明显的方式发展。文章探讨了道德规范的根源，从科学的视角探讨道德规范的形成机制，以及大脑进化和社会需求如何共同塑造了人类的道德观念。',
      },
    ],
  },
  {
    id: 'gk2024-013',
    title: 'Tom Sawyer: A River Adventure',
    cnTitle: '汤姆·索亚：河流冒险',
    description:
      '本文介绍了马克·吐温经典作品《汤姆·索亚历险记》的音乐剧改编版本。这部35分钟的音乐剧在Tall Stacks节上演出，包含了粉刷篱笆、墓地、岛屿和洞穴等经典场景，由当地创作团队改编并由学生演员主演。',
    category: '文化',
    wordCount: 116,
    coverColor: 'bg-violet-500',
    paragraphs: [
      {
        en: 'Tom Sawyer Play Is an Adventure. A 35-minute hand-clapping, foot-stomping musical version of a Mark Twain favorite returns with this Tall Stacks festival. "Tom Sawyer: A River Adventure" has all the good stuff, including the fence painting, the graveyard, the island and the cave.',
        zh: '《汤姆·索亚历险记》是一场冒险。一部35分钟的手拍脚跺的音乐版马克·吐温经典作品在这个Tall Stacks节上回归。"汤姆·索亚：河流冒险"包含了所有精彩的内容，包括粉刷篱笆、墓地、岛屿和洞穴。',
      },
      {
        en: "It is adapted by Joe McDonough, with music by David Kisor. That's the local stage writing team that creates many of the Children's Theatre of Cincinnati's original musicals, along with the holiday family musicals at Ensemble Theatre. This year Nathan Turner of Burlington is Tom Sawyer, and Robbie McMath of Fort Mitchell is Huck Finn. Turner, a 10th-grader at School for Creative and Performing Arts, is a familiar presence on Cincinnati's stages.",
        zh: '由乔·麦克唐纳改编，大卫·基索尔作曲。这是当地舞台创作团队，创作了许多辛辛那提儿童剧院的原创音乐剧，以及合奏剧院的假日家庭音乐剧。今年，伯灵顿的内森·特纳饰演汤姆·索亚，Fort Mitchell的罗比·麦克马思饰演哈克·芬恩。特纳是创意与表演艺术学校的10年级学生，在辛辛那提的舞台上是一个熟悉的面孔。',
      },
    ],
  },

  // ===== 2025 高考英语 =====

  {
    id: 'gk2025-001',
    title: 'The Greening of Planes, Trains and Automobiles',
    cnTitle: '飞机、火车和汽车的绿色化',
    description:
      '本文探讨交通运输领域的碳排放挑战，分析不同交通工具绿色转型的可行方案，包括汽车电池化、卡车氢燃料电池、火车电气化、船舶氨燃料以及航空可持续燃料。文章强调全球能源转型的紧迫性和可再生能源发展的必要性。',
    category: '环境',
    wordCount: 359,
    coverColor: 'bg-amber-500',
    paragraphs: [
      {
        en: "As the world races to decarbonize everything from the electricity grid to industry, it faces particular problems with transportation — which alone is responsible for about a quarter of our planet's energy-related greenhouse gas emissions. The fuels for transport need to be not just green, cheap and powerful, but also lightweight and safe enough to be carried around.",
        zh: '随着世界竞相将电力网络和工业等所有领域脱碳，交通运输面临着特殊的问题——仅交通运输就占全球能源相关温室气体排放的四分之一。交通燃料不仅需要绿色、廉价且高效，还要足够轻便和安全，便于携带。',
      },
      {
        en: 'Fossil fuels — mainly gasoline and diesel — have been extraordinarily effective at powering a diverse range of mobile machines. Since the industrial revolution, humanity has perfected the art of dredging these up, refining them, distributing them and combusting them in engines, creating a vast and hard-to-budge industry. Now we have to step away from fossil fuels, and the world is finding no one-size-fits-all replacement.',
        zh: '化石燃料——主要是汽油和柴油——在为各种移动机器提供动力方面一直非常有效。自工业革命以来，人类已经完善了开采、提炼、分配以及在发动机中燃烧化石燃料的技术，创造了一个庞大而难以动摇的产业。现在我们必须摆脱化石燃料，世界发现没有一种放之四海而皆准的替代品。',
      },
      {
        en: "Each type of transportation has its own peculiarities — which is one reason we have different formulations of hydrocarbons today, from gasoline to diesel, bunker fuel to jet fuel. Cars need a convenient, lightweight power source; container ships need enough oomph to last months; planes absolutely need to be reliable and to work at subzero temperatures. As the fossil fuels are phased out, the transport fuel landscape is 'getting more diverse,' says Timothy Lipman, codirector of the Transportation Sustainability Research Center at the University of California, Berkeley.",
        zh: "每种交通工具都有其特殊性——这也是我们今天有不同碳氢化合物配方的原因，从汽油到柴油，从船用燃料到航空燃料。汽车需要方便、轻便的动力源；集装箱船需要足够的动力维持数月；飞机绝对需要可靠并在零度以下也能工作。随着化石燃料逐步被淘汰，交通燃料的格局'变得更加多样化'，加州大学伯克利分校交通可持续性研究中心联合主任蒂莫西·利普曼说道。",
      },
      {
        en: "Every energy solution has its pros and cons. Batteries are efficient but struggle with their weight. Hydrogen — the lightest element in the universe — packs a huge energy punch, but it's expensive to make in a 'green' way and, as a gas, it takes up a lot of space. Liquid fuels that carry hydrogen can be easier to transport or drop into an existing engine, but ammonia is toxic, biofuels are in short supply, and synthetic hydrocarbons are hard to produce.",
        zh: "每种能源解决方案都有其优缺点。电池效率高但重量是个问题。氢——宇宙中最轻的元素——蕴含巨大的能量，但以'绿色'方式制取氢很昂贵，而且作为气体，它占用大量空间。携带氢的液体燃料更容易运输或直接加入现有发动机，但氨有毒，生物燃料供应不足，合成碳氢化合物也难以生产。",
      },
      {
        en: "This energy transition is global, and the amount of renewable energy the world will need is 'a little bit mind-blowing,' says mechanical engineer Keith Wipke at the National Renewable Energy Laboratory. It's estimated that the global demand for electricity could more than double by 2050. Fortunately, analyses suggest that renewables are up to the task. 'We need to speed up the development of green energy, and it will all get used,' says Wipke.",
        zh: "这一能源转型是全球性的，世界所需的可再生能源数量'有点令人震惊'，美国国家可再生能源实验室的机械工程师基思·维普克说。据估计，到2050年，全球电力需求可能增加一倍以上。幸运的是，分析表明可再生能源可以胜任这项任务。'我们需要加快绿色能源的开发，而且这些能源都会被用上，'维普克说。",
      },
    ],
  },
  {
    id: 'gk2025-002',
    title: 'Writing Is About Connection',
    cnTitle: '写作关乎连接',
    description:
      '文章讲述一位九年级写作课老师通过教学实践领悟写作真谛的故事。最初学生认为写作不重要，老师调整教学方式后，学生文思泉涌，老师最终理解写作的本质是连接人性——将人们置于他人的处境中，理解何为人类。',
    category: '教育',
    wordCount: 295,
    coverColor: 'bg-blue-500',
    paragraphs: [
      {
        en: "In my ninth-grade writing class last year, I met a cowboy who saved his town, a strict father who demanded his son earn straight A's, and a modern-day Juliet who died of heartbreak after her parents rejected the love of her young life. More than once, I found myself wondering just how my students, who'd created these people, knew their subjects so well.",
        zh: '去年在我的九年级写作课上，我遇到了一位拯救了小镇的牛仔、一位要求儿子门门得A的严厉父亲，以及一位因父母拒绝她年轻时的爱情而心碎致死的现代朱丽叶。不止一次，我发现自己很好奇，那些创造了这些人物的学生们是如何如此了解他们的主题的。',
      },
      {
        en: "But things were different for their first essay, which was about the question: 'Why is writing important?' Most of the essays filled less than one page, and few contained a sentence that could be interpreted as a thesis statement. I was shocked. Then I realized that the problem was the question itself. They could have written pages on the necessity of computers, but writing, in and of itself, simply didn't strike them as important. This would have to change.",
        zh: "但他们在第一篇作文——关于'为什么写作很重要'这个问题的作文——上的表现却不同。大多数作文不到一页，很少有能被视为论点的句子。我感到震惊。然后我意识到问题出在问题本身。他们本可以就电脑的必要性写上好几页，但写作本身根本没让他们觉得重要。这种情况必须改变。",
      },
      {
        en: 'As a new unit started, I asked everyone to write a persuasive piece on a health-related topic of their choice. This time they found the exercise much more interesting. For the next two assignments, a personal-narrative unit followed by a creative-writing workshop, I only required that the piece meet the specifications of its genre and that it contain a thesis. The results were staggering. The students took on diverse topics and turned in stories, 10 to 20 pages each, with characters that broadened my view and touched my heart.',
        zh: '随着新单元的开始，我让每个人就自己选择的与健康相关的话题写一篇说服性文章。这一次他们觉得这项练习有趣多了。在接下来的两次作业中——个人叙事单元和创意写作工作坊——我只要求作品符合其体裁规范并包含论点。结果令人惊叹。学生们选择了各种不同的主题，交上来的故事每篇都有10到20页，故事中的角色开阔了我的视野，触动了我的心灵。',
      },
      {
        en: "I walked into class believing that writing is important as a means of communication. However, my students demonstrated something more important to me. When the final bell rang in June, I walked away with a yearbook full of messages about writing's most powerful significance — the ability to connect people, to put us in another's skin, to teach us what it means to be human.",
        zh: '走进课堂时，我相信写作作为一种交流方式很重要。然而，我的学生们向我展示了更为重要的东西。当六月的最后一课铃响起时，我带着一本写满留言的毕业纪念册离开了——这些留言都在谈论写作最强大的意义：连接人们的能力，让我们设身处地地理解他人，教我们理解何以为人。',
      },
    ],
  },
  {
    id: 'gk2025-003',
    title: 'Why the Rush?',
    cnTitle: '为何匆忙？',
    description:
      "文章以交通方式变迁为切入点，批判汽车主导的街道规划导致儿童步行减少的现象，回溯Jane Jacobs等历史抗争的有限成果，介绍荷兰自行车基础设施和巴黎'15分钟城市'理念，呼吁重新思考街道的社区价值，建设更宜居的城市。",
    category: '社会',
    wordCount: 256,
    coverColor: 'bg-emerald-500',
    paragraphs: [
      {
        en: "While safety improvements might have been made to our streets in recent years, transport studies also show declines in pedestrian mobility, especially among young children. Many parents say there's too much traffic on the roads for their children to walk safely to school, so they pack them into the car instead.",
        zh: '虽然近年来我们的街道可能进行了安全改进，但交通研究也表明行人流动性在下降，尤其是儿童。许多父母说路上车辆太多，孩子们无法安全步行上学，因此他们用汽车送孩子上学。',
      },
      {
        en: 'Dutch authors Thalia Verkade and Marco te Brömmelstroet are bothered by facts like these. In their new book Movement: How to Take Back Our Streets and Transform Our Lives, they call for a rethink of our streets and the role they play in our lives.',
        zh: '荷兰作家塔利亚·韦尔克德和马尔科·特·布伦梅尔斯特罗特对这类事实感到不安。在他们的新书《运动：如何夺回我们的街道并改变我们的生活》中，他们呼吁重新思考我们的街道及其在我们的生活中所扮演的角色。',
      },
      {
        en: "Life on city streets started to change decades ago. Whole neighbourhoods were destroyed to make way for new road networks and kids had to play elsewhere. Some communities fought back. Most famously, a Canadian journalist who had moved her family to Manhattan in the early 1950s led a campaign to stop the destruction of her local park. Describing her alarm at its proposed replacement with an expressway, Jane Jacobs called on her mayor to champion 'New York as a decent place to live, and not just rush through.' Similar campaigns occurred in Australia in the late 1960s and 1970s as well.",
        zh: "城市街道的生活几十年前就开始改变了。整个社区被拆除，为新的道路网络让路，孩子们不得不去别处玩耍。一些社区进行了抗争。最著名的是，一位加拿大记者在20世纪50年代初将家人搬到曼哈顿后，发起了一场阻止摧毁她当地公园的运动。简·雅各布斯描述了她对用高速公路取代公园的方案的震惊，呼吁市长让'纽约成为一个体面的居住地，而不仅仅是匆匆穿过的地方'。澳大利亚在20世纪60年代末和70年代也发生了类似的抗争活动。",
      },
      {
        en: 'Although these campaigns were widespread, the reality is that the majority of western cities were completely redesigned around the needs of the motor car. The number of cars on roads has been increasing rapidly. In Australia we now have over twenty million cars for just over twenty-six million people, among the highest rate of car ownership in the world.',
        zh: '尽管这些抗争活动广泛存在，但现实是大多数西方城市都围绕汽车的需求进行了彻底改造。道路上的汽车数量一直在迅速增加。在澳大利亚，我们现在有超过2000万辆汽车，而人口仅略高于2600万，是世界上汽车拥有率最高的国家之一。',
      },
    ],
  },
  {
    id: 'gk2025-004',
    title: 'Microplastics in Tap Water',
    cnTitle: '自来水中的微塑料',
    description:
      '本文聚焦微塑料污染这一全球性环境问题，介绍中国暨南大学曾博士团队的研究发现——简单地将自来水煮沸5分钟可以去除80%以上的微塑料颗粒。微塑料被水垢的晶体结构捕获，硬水去除效果优于软水。文章传递了务实解决环境问题的科学方案。',
    category: '环境',
    wordCount: 360,
    coverColor: 'bg-rose-500',
    paragraphs: [
      {
        en: 'Microplastics have become a common source of pollution across the Earth — they have settled in the deep sea and on the Himalayas, stuck inside volcanic rocks, filled the stomachs of seabirds and even fallen in fresh Antarctic snow. They are even appearing inside human bodies.',
        zh: '微塑料已成为地球上常见的污染源——它们沉积在深海和喜马拉雅山上，卡在火山岩中，填满海鸟的胃，甚至落在南极的新雪中。它们甚至开始出现在人体内。',
      },
      {
        en: 'Boiling tap water before use can remove at least 80 per cent of the tiny, potentially harmful plastic particles it contains. Nano and microplastics (NMPs) are pieces of plastics like polystyrene, polythene and polypropylene that range from between 0.001 to 5 millimetres in diameter. Their impact on health is still being studied, but researchers suspect they are damaging to humans.',
        zh: '使用前将自来水煮沸可以去除至少80%的微小、潜在有害的塑料颗粒。纳米和微塑料（NMPs）是直径在0.001到5毫米之间的塑料碎片，如聚苯乙烯、聚乙烯和聚丙烯。它们对健康的影响仍在研究中，但研究人员怀疑它们对人体有害。',
      },
      {
        en: 'Eddy Zeng at Jinan University in China and his colleagues took samples of tap water and measured their levels of NMPs, finding an average concentration of 1 milligram per litre. They then boiled the samples for 5 minutes, before allowing them to cool. The levels of NMPs were then remeasured and found to have reduced by more than 80 per cent.',
        zh: '中国暨南大学的曾博士及其同事采集了自来水样本，测量了其中NMPs的含量，发现平均浓度为每升1毫克。然后他们将样本煮沸5分钟，待冷却后重新测量NMPs含量，发现减少了80%以上。',
      },
      {
        en: "'We estimated that intakes of NMPs through boiled water consumption were two to five times less than those through tap water on a daily basis,' says Zeng. 'This simple but effective boiling-water strategy can 'decontaminate' NMPs from household tap water and has the potential for harmlessly alleviating human exposure to NMPs through water consumption.'",
        zh: "曾博士说：'我们估计，通过饮用沸水摄入的NMPs量比饮用自来水低两到五倍。' '这种简单但有效的煮沸策略可以从家庭自来水中'净化'NMPs，并有可能无害地减少人类通过饮水接触NMPs的风险。'",
      },
      {
        en: "The NMPs were removed by becoming ensnared in crystalline structures of limescale formed from the calcium in the water, says Zeng. More particles were removed from 'hard' water — that containing high levels of calcium — than from 'soft' water, which has lower levels of it. Allowing the water to reach boiling point was an important contributing factor to how efficiently those crystalline structures were created. 'Boiling water has some other benefits, such as killing bacteria and parasites and removing trace heavy metals,' he says.",
        zh: "曾博士解释说，NMPs是通过被水中钙形成的石灰的晶体结构捕获而被去除的。硬水——含有高浓度钙的水——比软水——钙含量较低的水——去除更多颗粒。让水达到沸点是这些晶体结构高效形成的重要因素。'煮沸水还有其他好处，比如杀死细菌和寄生虫，以及去除微量重金属，'他说。",
      },
      {
        en: "'The way they demonstrated how things were deposited through the boiling process was nice,' says Caroline Gauchotte-Lindsay at the University of Glasgow, UK. However, she adds that the world should be seeking to solve the problem of microplastics in drinking water long before they reach homes. 'We should be looking into modifying drinking water treatment plants so...'",
        zh: "英国格拉斯哥大学的卡罗琳·高绍特-林赛说：'他们展示的沸水过程中物质沉积的方式很好。'然而，她补充说，世界应该寻求在微塑料到达家庭之前解决饮用水中的微塑料问题。'我们应该考虑改进饮用水处理厂，以便……'",
      },
    ],
  },
  {
    id: 'gk2025-005',
    title: 'Giving Stuff Away',
    cnTitle: '捐赠物品',
    description:
      '作者和丈夫卖房搬家时，将闲置多年的玻璃花瓶从标价出售改为免费赠送。这一举动带来了意想不到的快乐，激励作者发布更多闲置物品。在处理物品的过程中，既避免了物品被填埋，也收获了与他人交流的快乐和满足感。',
    category: '环境',
    wordCount: 239,
    coverColor: 'bg-violet-500',
    paragraphs: [
      {
        en: "One August afternoon, I sat in my kitchen staring at a glass vase that hadn't seen daylight since my wedding. My husband and I had just sold our house and we were busy emptying out the beloved home our family had spent 23 years filling up. We had decided on key items for the apartment we were moving to in town, donated what we could, and rented a place to store our supposedly important objects. That left a house still stuffed with things that, while not particularly valuable, didn't belong in a landfill.",
        zh: '八月的一个下午，我坐在厨房里盯着一个自婚礼后就再也没见过天日的玻璃花瓶。我和丈夫刚卖掉房子，正忙着清空我们家人花了23年填满的心爱家园。我们已经为要搬进城里的公寓选好了重要物品，捐掉了能捐的东西，还租了一个地方存放我们 supposedly 重要的物件。这就留下了一个仍然堆满东西的房子，这些东西虽然不算特别值钱，但也不该被丢进垃圾填埋场。',
      },
      {
        en: "I took a picture of the vase and posted it online, for $10. A couple of messages came in, one wanting additional photos, another asking for a price cut. As our move day drew near, I settled on a new price ($0) and reposted it. The description: 'I hate this vase. Maybe you won't.' In an instant, a woman raced into my house and left happily with the vase.",
        zh: "我给花瓶拍了张照片，标价10美元发到网上。收到了几条消息，有人想要更多照片，还有人要求降价。随着搬家日临近，我把价格改为0美元，重新发布了。描述是：'我讨厌这个花瓶。也许你不会。'转眼间，一位女士飞奔进我家，开心地带着花瓶离开了。",
      },
      {
        en: 'Encouraged, I posted more. My daily posts and the visits I received became a precious ray of light in the chaos of my house. Each exchange provided a chance to spare the landfill and to please another person I might not otherwise have encountered.',
        zh: '受到鼓舞，我发布了更多物品。我的每日帖子和来访者在房屋搬家的混乱中成为一道珍贵的光芒。每一次交换都提供了一个避免填埋垃圾、取悦一个我原本可能永远不会遇到的陌生人的机会。',
      },
      {
        en: "I sit in my apartment today, loving each of the items that share our small space. I take joy in knowing that, somewhere nearby, someone is appreciating something that couldn't come with us.",
        zh: '今天我坐在公寓里，喜爱着与我们共享这个小空间的每一件物品。想到在附近的某个地方，有人正在欣赏一件无法随我们搬来的东西，我感到十分快乐。',
      },
    ],
  },
  {
    id: 'gk2025-006',
    title: 'Go Art Exhibition in Shanghai',
    cnTitle: '上海围棋艺术展',
    description:
      '本文介绍上海久事美术馆举办的围棋主题艺术展，巧妙融合中国传统文化、前沿人工智能与当代艺术。展览策展人阐述了围棋黑白棋子中蕴含的东方哲学智慧，以及围棋文化与极简主义、概念艺术和表现主义的对话。',
    category: '文化',
    wordCount: 234,
    coverColor: 'bg-cyan-500',
    paragraphs: [
      {
        en: 'An exhibition at the Jiushi Art Museum in Shanghai is featuring artwork inspired by Go, one of the oldest board games in the world, which originated in China more than 4,000 years ago. Go, or weiqi in Chinese, is one of the earliest binary-based games. The movements of the black and white pieces reflect the basic ideas of Eastern philosophy, according to Tu Ningning, curator of the exhibition.',
        zh: "上海久事美术馆正在举办一场以围棋为灵感的艺术展。围棋是世界上最古老的棋类游戏之一，起源于4000多年前的中国。围棋，或称'弈'，是最早基于二进制的游戏之一。据展览策展人屠宁宁介绍，黑白棋子的走法反映了东方哲学的基本思想。",
      },
      {
        en: "'The exhibition brings together Go culture, cutting-edge technology and contemporary art,' says Tu. 'We hope to present the rather abstract Go game and AI in a visual context, and initiate dialogues with minimalism art, conceptual art and expressionism.'",
        zh: "屠宁宁说：'这次展览将围棋文化、前沿技术与当代艺术融为一体。我们希望在一个视觉语境中呈现相对抽象的围棋游戏和人工智能，并与极简主义艺术、概念艺术和表现主义展开对话。'",
      },
      {
        en: "'Each move should serve a long-term purpose. You try to lead the opponent into your trap and force them to follow your guidance till they lose,' explains Wang Wei, a Go player among the visitors to the exhibition. 'The players' personalities are revealed during the game, and one's weaknesses are exposed to the opponent,' she adds. 'A decent winner always tries to outplay the opponent by no more than one or two points as a gesture of modesty and respect for the other side.'",
        zh: "参观者中的围棋选手王伟解释道：'每一步都应该有长远的意图。你试图将对手引入你的陷阱，迫使他们按照你的引导走，直到他们输掉。'她补充说：'棋手们的性格会在对局中展现出来，一个人的弱点也会暴露给对手。' '一个体面的赢家总是试图只以一两分的优势战胜对手，作为对对手谦逊和尊重的姿态。'",
      },
      {
        en: 'Tu says it was the balance between the black and white pieces, beauty in the strategic placement of the pieces, and the energy flow following each move that inspired artists to create oil paintings, sculptures, digitally generated graphics and silk-screen prints for the showcase.',
        zh: '屠宁宁说，正是黑白棋子之间的平衡、棋子战略布局的美感以及每一步之后的能量流动，启发了艺术家们为这次展览创作油画、雕塑、数字生成图像和丝网版画。',
      },
    ],
  },
  {
    id: 'gk2025-007',
    title: 'English Market Towns to Visit in the UK',
    cnTitle: '英国值得游览的集市城镇',
    description:
      '本文描绘了英国四个历史悠久、风景各异的英格兰小镇——赫里福德、勒德洛、什鲁斯伯里和梅瓦吉西。每个小镇都有独特的个性，由几个世纪以来生产和交易的商品塑造而成。文章展示了自然与人文景观的融合之美，以及英国深厚的历史文化底蕴。',
    category: '文化',
    wordCount: 250,
    coverColor: 'bg-orange-500',
    paragraphs: [
      {
        en: 'English market towns come in many shapes and sizes. Each has a personality shaped by the goods and services produced and traded for centuries. But each town has more to do than shop.',
        zh: '英国的集市小镇形态各异、大小不一。每个小镇都有由几个世纪以来生产和交易的商品与服务塑造出的独特个性。但每个小镇可做的事情远不止购物。',
      },
      {
        en: "Hereford has remained a lively market town since 1189. Skirting the town square, you'll find lovely shops, eateries, and the Black and White House Museum. The Hereford Cathedral is the most impressive building in town. It's also home to an ancient library. One of the four original copies of the Magna Carta is displayed there.",
        zh: '赫里福德自1189年以来一直是一个热闹的集市小镇。环绕着市政广场，你会发现可爱的商店、餐馆以及黑白相间的房子博物馆。赫里福德大教堂是镇上最宏伟的建筑，里面还藏有一座古老的图书馆。四份《大宪章》原件中的一份就陈列在那里。',
      },
      {
        en: "Ludlow is known as the Foodie Center of England. Butcher shops, greengrocers, bakeries, and cheese shops line the town square. Bordering the square, the Ludlow Castle is a 'must explore' medieval stronghold. The three-day Ludlow Food Festival is held each September.",
        zh: "勒德洛被誉为英格兰的美食中心。肉铺、蔬果店、面包店和奶酪店排列在市政广场周围。毗邻广场的是勒德洛城堡，这是一座'必须探索'的中世纪要塞。为期三天的勒德洛美食节每年九月举行。",
      },
      {
        en: 'Getting to Shrewsbury Town Center from London is challenging but worth the anxiety. The River Severn has a significant turn through town, almost making an island of Shrewsbury Town Center. The shape creates a perfect market where goods could be shipped and received using the river as a highway. Flowers are everywhere — hanging baskets, window boxes, and planters — just what you imagine in an attractive English market town.',
        zh: '从伦敦前往什鲁斯伯里市中心虽然费时但值得一去。塞文河在镇内有一个大转弯，几乎把什鲁斯伯里市中心变成了一座岛屿。这种形状创造了一个完美的市场，货物可以利用河流作为高速公路进行运输和接收。鲜花无处不在——吊篮、窗台花箱和花盆——这正是你想象中的迷人的英国集市小镇。',
      },
      {
        en: "Even if you haven't been to the small fishing village Mevagissey, you've probably seen it in a movie or British TV show. The working harbor took shape in 1774. Fishermen go out to sea daily and sell their fish in harbor-side markets. Don't leave the harbor without a traditional Cornish pie. It's delicious.",
        zh: '即使你没去过梅瓦吉西这个小渔村，你可能也在电影或英剧中见过它。这个正在运作的港口于1774年形成。渔民们每天出海，在海港边的市场销售他们的鱼。离开港口时别忘了尝尝传统的康沃尔馅饼。非常美味。',
      },
    ],
  },
  {
    id: 'gk2025-008',
    title: 'The Hospital Teacher',
    cnTitle: '医院教师',
    description:
      '文章讲述开设在斯坦福大学露西尔·帕卡德儿童医院中的学校如何帮助住院患者继续学习。Kathy Ho老师不仅是教师，还扮演教练、顾问和安慰者的角色，帮助学生保持与外界同龄人同步，为回归正常学校做准备，体现了对弱势群体的关怀和教育的温度。',
    category: '教育',
    wordCount: 303,
    coverColor: 'bg-teal-500',
    paragraphs: [
      {
        en: "Kathy Ho teaches high school inside Lucile Packard Children's Hospital Stanford (LPCH). 'Sometimes I don't like saying that I'm a teacher,' says Ho. 'People get in their minds an idea of what teachers do, but that's not really what it is here.'",
        zh: "Kathy Ho在斯坦福大学露西尔·帕卡德儿童医院（LPCH）里教高中课程。'有时候我不喜欢说自己是一名教师，'Ho说。'人们心中对教师的工作有一种固定的看法，但这里的情况并不一样。'",
      },
      {
        en: "'Here' is room 386, where each year, about 500 LPCH patients also become students. The hospital school is free of parents, doctors, and medical procedures. It's a place of learning. About half of Ho's students stay for a week or less; others are there for more than a year. Most of Ho's students will recover, which means that preparing them to return to school is an increasingly important component of care.",
        zh: "'这里'指的是386号房间，每年约有500名LPCH患者在这里也成为学生。这所医院学校里没有家长、医生和医疗程序，它是一个学习的地方。Ho的学生中大约一半只停留一周或更短时间，有些则住一年以上。Ho的大多数学生将会康复，这意味着为他们重返学校做准备日益成为护理的重要组成部分。",
      },
      {
        en: "Still, in room 386, academics don't come first. Physical health and mental health are the priority. 'If you're scared about something and thinking only about that, there's no way you're going to be able to learn,' Ho says. 'I'm a coach, an adviser, and a comforter, and that's what it means to be a hospital teacher.'",
        zh: "尽管如此，在386号房间里，学业并不是第一位的。身体健康和心理健康才是优先事项。'如果你对某事感到害怕，满脑子只想着那件事，你就不可能学习，'Ho说。'我是教练、顾问和安慰者，这就是医院教师的意义。'",
      },
      {
        en: "There are up to 30 students at any given time in Ho's class. She generally works with their regular teachers to get lessons and tests being used at their home schools. Some teachers don't give the kids any assignments; they express sympathy instead. 'I feel like it is a disservice to the kids,' Ho says. 'They think their teachers don't care about their schoolwork.'",
        zh: "Ho的教室里任何时候都有多达30名学生。她通常与学生们原来的老师合作，获取他们原学校使用的课程和考试资料。有些老师不给孩子们布置任何作业，只是表示同情。'我觉得这对孩子们是一种伤害，'Ho说。'他们会认为老师不关心他们的学业。'",
      },
      {
        en: "Ho recognizes the psychological benefit of helping kids keep up with their peers outside the hospital. 'I actually think the medicine is only a small piece for some problems,' says Julie Good, director of pain management services at LPCH. 'It's about problem-solving around what it means to have a full life. Those kids have dreams. School can keep those dreams alive by giving kids a way to learn and grow.'",
        zh: "Ho认识到帮助孩子们跟上医院外同龄人的步伐所带来的心理益处。'事实上，我认为药物对于某些问题只是很小的一部分，'LPCH疼痛管理服务主任Julie Good说。'这是关于解决如何拥有完整生活的问题。那些孩子有自己的梦想。学校可以通过为孩子们提供学习和成长的途径来让这些梦想保持鲜活。'",
      },
    ],
  },
  {
    id: 'gk2025-009',
    title: 'Indoor Plants Boost Your Mood',
    cnTitle: '室内植物提升心情',
    description:
      '文章从室内植物网店销售火爆的现象说起，介绍绿植对人们情绪和思维影响的相关科学研究——降低皮质醇水平、提高学业和工作效率、减少30%的病假率。倡导栽培室内植物的健康生活方式，强调照料植物是耐心和学习的锻炼。',
    category: '健康',
    wordCount: 261,
    coverColor: 'bg-amber-500',
    paragraphs: [
      {
        en: "When Sonja Detrinidad opened her online shop selling houseplants, she didn't have high hopes for it. But the opposite happened: She was flooded, shipping out 1,200 orders in June of 2020 alone. In the past year, Detrinidad sent out more than 70,000 plants. Her success is just one example of increased time at home leading to an explosion in the houseplant industry.",
        zh: '当Sonja Detrinidad开设销售室内植物的网店时，她并没有抱太大希望。但结果却恰恰相反：订单蜂拥而至，仅2020年6月就发出了1200单。在过去的一年里，Detrinidad发送了超过70000株植物。她的成功只是居家时间增加导致室内植物产业爆发的一个例子。',
      },
      {
        en: "'Plants are in fashion right now,' says Dr. Melinda Knuth, a researcher from the University of Florida. 'People who live in plant-rich environments report a higher life satisfaction rating,' she says. 'Adding more nature to our environment can change our mood and how we think.' Plants can improve our state of mind in a few ways but the biggest is by decreasing our level of cortisol, the stress hormone in our body.",
        zh: "'植物现在很流行，'佛罗里达大学的研究员Melinda Knuth博士说。'生活在富含植物环境中的人们报告更高的生活满意度评分，'她说。'在我们的环境中增加更多自然可以改变我们的情绪和思维方式。'植物可以通过多种方式改善我们的精神状态，但最主要的是降低我们体内压力荷尔蒙皮质醇的水平。",
      },
      {
        en: "'Students who are around plants perform better academically than students who are in a classroom without plants,' says Knuth. 'This productivity also translates into the workplace for adults. Our study showed that there was a 30% decrease in sick leave for people who were in plant-rich workplaces.'",
        zh: "'周围有植物的学生比在没有植物的教室里的学生学业表现更好，'Knuth说。'这种生产力也转化为成年人的工作场所。我们的研究表明，在富含植物的工作场所工作的人病假减少了30%。'",
      },
      {
        en: "If you're among the groups of people who are enjoying the mental and physical health benefits of surrounding yourself with plants, don't beat yourself up if one (or a few!) doesn't make it. 'Doctors practice medicine and lawyers practice law and you should allow yourself the practice it takes to sustain a plant. Tending to plants is an exercise in patience and learning. Be invested in taking care of it, but if it dies, go get another one,' Detrinidad says.",
        zh: "如果你是那些享受被植物包围所带来的身心健康益处的人之一，如果有一株（或几株）植物没能存活，不要自责。Detrinidad说：'医生练习医学，律师练习法律，你也应该允许自己练习如何养活一株植物。照料植物是耐心和学习的锻炼。要投入精力照顾它，但如果它死了，就去再买一株。'",
      },
    ],
  },
  {
    id: 'gk2025-010',
    title: 'Wasted Food Becomes Haute Cuisine',
    cnTitle: '废弃食物变成高级美食',
    description:
      '通过纽约Blue Hill餐厅wastED实验项目的案例，本文介绍将食材边角料加工成美味佳肴的创新实践。餐厅用通常被丢弃的鱼软骨、果汁渣、甘蓝茎等部位制作精致菜肴，以此提高人们对食物浪费问题的意识，生动阐释节约食物和物尽其用的可持续发展理念。',
    category: '环境',
    wordCount: 328,
    coverColor: 'bg-blue-500',
    paragraphs: [
      {
        en: "Does your soul die a little every time you throw away unused food? Mine does. Maybe that feeling comes from growing up in South Africa, where the phrase 'there are children starving in Africa' was more of an uncomfortable reminder of fact than a prayer at dinner time.",
        zh: "每当你扔掉未吃的食物时，你的灵魂会死掉一点吗？我的会。也许这种感觉来自我在南非长大的经历，在那里'非洲有孩子在挨饿'这句话与其说是晚餐时的祈祷，不如说是一个令人不安的事实提醒。",
      },
      {
        en: "Food waste is a growing concern in the restaurant, supermarket, and supply chain industries. From technological solutions to educational campaigns, food producers and sellers are looking for ways to use more of what we're already growing. But last month, one popular New York City restaurant tried a different way: It changed its menu to exclusively offer food that would otherwise be thrown away.",
        zh: '食物浪费正日益成为餐馆、超市和供应链行业关注的问题。从技术创新到宣传教育活动，食品生产商和销售商正在寻找方法来更多地利用我们已经种植的食物。但上个月，纽约市一家颇受欢迎的餐厅尝试了不同的方式：它将菜单改为专门提供原本会被扔掉的食物。',
      },
      {
        en: "For two weeks in March, Greenwich Village's Blue Hill restaurant was renamed wastED, and served items like fried skate cartilage, a juice pulp burger, and a dumpster diver's vegetable salad. Each dish was tailor-made to raise awareness regarding food waste.",
        zh: "三月的前两周，格林威治村的Blue Hill餐厅改名为wastED，提供炸鳐鱼软骨、果汁渣汉堡和 dumpster diver's 蔬菜沙拉等菜品。每道菜都是量身定做的，目的是提高人们对食物浪费问题的认识。",
      },
      {
        en: 'A study by the Food Waste Alliance determined that the average restaurant generates 33 pounds of food waste for every $1,000 in revenue, and of that waste only 15.7% is donated or recycled. Up to 84.3% is simply thrown out. Restaurants like Silo in the UK have experimented with zero-waste systems, but wastED took the concept to its logical conclusion.',
        zh: '食物浪费联盟的一项研究确定，普通餐馆每产生1000美元的收入就会产生33磅的食物浪费，而这些浪费中只有15.7%被捐赠或回收。高达84.3%的食物被直接扔掉。英国的Silo等餐厅尝试过零浪费系统，但wastED将这一概念推向了合乎逻辑的结论。',
      },
      {
        en: "It should be noted that none of the items on wastED's menu was technically made from garbage. Instead, all the ingredients used were examples of meat cuts and produce that most restaurants would never consider serving. Things like kale ribs, fish collars, rejected sweet potatoes, and cucumber butts were all re-appropriated and, with the help of a number of good chefs, turned into excellent cuisine.",
        zh: '应该指出的是，wastED菜单上的菜品在技术上都不是用垃圾制作的。相反，所有使用的食材都是大多数餐厅永远不会考虑供应的肉块和农产品。像甘蓝茎、鱼颈骨、被淘汰的红薯和黄瓜屁股这样的食材都被重新利用，在许多优秀厨师的帮助下，变成了精美的菜肴。',
      },
      {
        en: 'Though wastED received enthusiastic reviews, it was designed from the start as a short-lived experiment; Blue Hill has since returned to its regular menu. Nevertheless, it serves as a reminder that there are many ways to address problems of sustainability, and that you can make an amazing meal out of almost anything.',
        zh: '尽管wastED获得了热情的好评，但它从一开始就被设计为一个短暂的实验；Blue Hill后来恢复了常规菜单。尽管如此，它提醒我们，有许多方法可以解决可持续性问题，而且你几乎可以用任何东西做出一顿令人惊叹的大餐。',
      },
    ],
  },
  {
    id: 'gk2025-011',
    title: 'Fitness Grandma',
    cnTitle: '健身奶奶',
    description:
      '65岁的Evelyn Donohue奶奶在经历饮食失调和健康危机后决心改变生活方式，通过健身和在网上分享心得重燃生命热力。她练出了令人印象深刻的肌肉并收获了大量社交媒体粉丝，诠释了银发族突破年龄桎梏的勇气，展现了体育运动对身心健康的促进作用。',
    category: '健康',
    wordCount: 217,
    coverColor: 'bg-emerald-500',
    paragraphs: [
      {
        en: "Evelyn Donohue is a 65-year-old grandma. She only started to exercise seven years ago after having a wake-up call. She'd been struggling with eating disorders and health issues, which eventually led her to getting surgery. After that experience, she knew that she needed to make a change. Determined to turn her life around, Ms Donohue began to work out and follow a healthy lifestyle, before discovering a passion for weightlifting.",
        zh: 'Evelyn Donohue是一位65岁的奶奶。她七年前才在一次警钟之后开始锻炼。她一直与饮食失调和健康问题作斗争，最终不得不接受手术。那次经历后，她知道她需要做出改变。决心扭转人生的Donohue女士开始锻炼并遵循健康的生活方式，随后发现了对举重的热爱。',
      },
      {
        en: 'Since setting out on the journey, the fitness lover has not only managed to build an impressive set of muscles — but also a huge following on social media.',
        zh: '自从踏上这段旅程以来，这位健身爱好者不仅练出了一组令人印象深刻的肌肉——还在社交媒体上积累了大量的粉丝。',
      },
      {
        en: "The well-liked grandma regularly posts workout content, explaining there's no reason others can't look this good. She said it was all down to some key aspects. 'Hold on: Consider failure as a stepping-stone to success and never give up. Stick to your plan,' she said. 'Help others: Lift others up on your journey. Success is sweeter when shared.' She previously explained that 'you do not need to have an amazing body to exercise... the goal is to feel good, not look good.'",
        zh: "这位受欢迎的奶奶定期发布锻炼内容，解释说其他人没有理由不能看起来这么好。她说这一切都归功于一些关键方面。'坚持：把失败视为成功的垫脚石，永不放弃。坚持你的计划，'她说。'帮助他人：在你的旅程中鼓舞他人。分享时的成功更加甜蜜。'她此前解释说'你不需要拥有令人惊叹的身材才能锻炼……目标是感觉良好，而不是看起来好看。'",
      },
      {
        en: 'Ms Donohue used to be laughed at for being too old to work out, but she has proved the doubters wrong in the best possible way and has indeed become an inspiration for many social media users.',
        zh: 'Donohue女士曾经因为年纪太大而健身被人嘲笑，但她以最好的方式证明了怀疑者是错误的，并且确实成为了许多社交媒体用户的灵感来源。',
      },
    ],
  },
  {
    id: 'gk2025-012',
    title: 'Restaurant Encounter',
    cnTitle: '餐厅邂逅',
    description:
      '本文是一段餐厅偶遇的对话。Kevin和Grace在一家牛排馆意外相遇，Kevin邀请Grace加入他和表妹Fiona的聚餐，但Grace因已与David等朋友有约而婉拒。对话展现了老友重逢时的亲切寒暄和社交礼仪，同时提到了各自的生活近况。',
    category: '生活',
    wordCount: 131,
    coverColor: 'bg-rose-500',
    paragraphs: [
      {
        en: "M: Hi, Grace. Haven't seen you for some time! W: Oh, Kevin. Nice to see you. Are you also here for dinner? M: Yes. My cousin Fiona is in town, and this is her favorite steakhouse. You met her last year, right? W: Yes, at Jennifer's wedding. M: Right. Look, are you here alone? Would you like to join us?",
        zh: '男：嗨，Grace。好久不见了！女：哦，Kevin。很高兴见到你。你也是来这儿吃饭的吗？男：是的。我表妹Fiona来城里了，这是她最喜欢的牛排馆。你去年见过她的，对吧？女：是的，在Jennifer的婚礼上。男：对了。你在一个人吃饭吗？愿意加入我们吗？',
      },
      {
        en: "W: That's very nice of you, but I'm meeting David and some other friends for dinner. You remember David from Class Two? M: Of course. He was the captain of our school's basketball team. I haven't seen him since graduation. W: He worked abroad for 3 years and has just come back. M: Well, I'll go and say a quick hello. We definitely should get together sometime and have a drink.",
        zh: '女：你太好了，但我约了David和其他几个朋友吃饭。你还记得二班的David吗？男：当然记得。他是我们学校篮球队的队长。毕业后我就没见过他了。女：他在国外工作了三年，刚回来。男：好吧，我去跟他打个招呼。我们改天一定要聚一聚，喝一杯。',
      },
    ],
  },
  {
    id: 'gk2025-013',
    title: 'TV Programs: Entertainment vs Education',
    cnTitle: '电视节目：娱乐与教育',
    description:
      '对话探讨了电视节目的娱乐性和教育性之争。女士不满新闻和纪录片减少、真人秀增多的趋势，认为电视应该教育观众而非一味迎合。男士则认为电视的本质是娱乐，只要保持各类节目的平衡即可，想受教育应该去大学。',
    category: '社会',
    wordCount: 130,
    coverColor: 'bg-violet-500',
    paragraphs: [
      {
        en: "W: There's nothing decent to watch these days on TV. M: Nothing decent? There's tons of stuff. W: They've cut down on the number of news programs, and the number of documentaries. All have been replaced by these stupid reality shows and game shows, you know. M: Well, they often make me laugh. People want to watch that kind of thing. It's good, you know. As long as there's a balance, there's a bit of this, a bit of that.",
        zh: '女：这些天电视上没什么好看的节目。男：没什么好看的？节目多着呢。女：新闻节目和纪录片的数量都被削减了。你知道，都被这些愚蠢的真人秀和游戏节目取代了。男：嗯，它们经常让我发笑。人们想看那种东西。这挺好的，你知道的。只要保持平衡，有这种也有那种。',
      },
      {
        en: "W: Should we be giving people what they want to watch? Or should we be, you know, trying to educate them? M: Well, TV is there for entertainment. If you want an education, you go to university or college or something, don't you? W: No. I really don't think so.",
        zh: '女：我们应该给人们想看的东西吗？或者我们应该试着教育他们？男：嗯，电视就是用来娱乐的。如果你想受教育，你去大学或学院什么的，不是吗？女：不。我真的不这么认为。',
      },
    ],
  },
  {
    id: 'gk2025-014',
    title: 'School Service Program',
    cnTitle: '学校服务项目',
    description:
      '本段采访介绍了Mountainside高中的社区服务项目。社区成人可以来学校听课或参加晚间成人课程，学生也可以到社区实践，去农场、工厂、医院、养老院、图书馆甚至政府部门工作。这一项目让学校成为学生生活和社区的一部分，促进家校互动与相互理解。',
    category: '教育',
    wordCount: 191,
    coverColor: 'bg-cyan-500',
    paragraphs: [
      {
        en: "W: Welcome to Education Update. This is Kathy. We have Robert Hall from Mountainside High School with us today. Hello, Mr. Hall. Could you tell us about the service program in your school? M: Okay. It goes like this. On certain days each month, adults from the neighborhood sit in class with the students and see what's going on in the school.",
        zh: '女：欢迎收听《教育动态》。我是Kathy。今天我们请来了Mountainside高中的Robert Hall先生。您好，Hall先生。您能介绍一下贵校的服务项目吗？男：好的。是这样的。每月特定的日子，社区的成年人会和学生们一起坐在教室里，看看学校里发生了什么。',
      },
      {
        en: "W: That's interesting. What else can they do? M: They can also take adult courses in the evenings for both fun and serious learning. W: What about the students? What can they do in the program? M: Well, they can change places with adults and go working on a farm or in a factory or taking care of the housework.",
        zh: '女：真有意思。他们还能做什么？男：他们还可以在晚上参加成人课程，既有趣味性的也有严肃学习性质的。女：那学生们呢？他们在项目中能做什么？男：嗯，他们可以和成年人互换位置，去农场或工厂工作，或者做家务。',
      },
      {
        en: "W: Good. This helps them better understand the lives of their parents and know more about their neighborhood. M: Yes. Students have a chance to work in hospitals, nursing homes, libraries, and even in government offices. W: So the school is not only part of the student's lives, but also part of the neighborhood. M: That's exactly what our service program is for. W: Great. Thank you, Mr. Hall.",
        zh: '女：很好。这有助于他们更好地了解父母的生活，更多地了解自己的社区。男：是的。学生们有机会在医院、养老院、图书馆甚至政府部门工作。女：所以学校不仅是学生生活的一部分，也是社区的一部分。男：这正是我们服务项目的目的。女：太好了。谢谢您，Hall先生。',
      },
    ],
  },
  {
    id: 'gk2025-015',
    title: 'Climate Change Art Project',
    cnTitle: '气候变化艺术项目',
    description:
      "演讲者介绍如何通过艺术项目传播气候变化意识。她居住在低洼临海城市，受海平面上升威胁，因此发起了'水下业主协会'艺术项目，用数千个标牌标注房屋海拔高度以警示气候变化风险。这一项目已经产生了现实影响，促使居民成立了真正的业主协会来应对气候变化。",
    category: '环境',
    wordCount: 175,
    coverColor: 'bg-orange-500',
    paragraphs: [
      {
        en: "Good evening. Tonight, I'll continue to share how we can use art to spread the word about the changing climate. In our day-to-day lives, climate change can be hard to see, but some places will feel the changes sooner than others. The city I live in is very flat and close to the water line. And rising sea levels are already creating floods.",
        zh: '晚上好。今晚，我将继续分享如何利用艺术来传播关于气候变化的信息。在我们的日常生活中，气候变化可能很难被察觉，但有些地方会比其他地方更早感受到变化。我居住的城市地势平坦，接近海平面。而且海平面上升已经造成了洪水。',
      },
      {
        en: "So I decided to do something to make it impossible to ignore. I started an art project called Underwater Homeowners' Association and painted numbers onto thousands of large signs. Each number showed how high someone's house was above sea level. A one would mean that if the sea level rose one foot, the building would flood.",
        zh: "所以我决定做点什么，让这个问题无法被忽视。我发起了一个名为'水下业主协会'的艺术项目，在数千个大标牌上画上数字。每个数字显示某人的房子高于海平面多少。数字一意味着如果海平面上升一英尺，建筑物就会被淹没。",
      },
      {
        en: 'I gave the signs to homeowners who put them in their yards. Kids painted more signs and put them near their schools and along busy roads. The project has already had a real world effect. The people who put the signs in their yards created a real homeowners association to address climate change in their communities.',
        zh: '我把标牌发给房主们，他们把它们插在自家院子里。孩子们画了更多的标牌，放在学校附近和繁忙的道路旁。这个项目已经产生了现实影响。那些在院子里插标牌的人成立了一个真正的业主协会来应对他们社区的气候变化。',
      },
    ],
  },
  {
    id: 'gk2025-016',
    title: 'Smartphone Addiction Among Teenagers',
    cnTitle: '青少年智能手机成瘾',
    description:
      '对话讨论了青少年智能手机成瘾的问题。Sam担心女儿Jillian沉迷智能手机影响了学习和专注力，女士表示这种情况很常见，95%的青少年拥有或可以使用智能手机。许多学校已经出台了禁止或控制在校手机使用的政策，且这些政策带来了积极的变化。',
    category: '社会',
    wordCount: 120,
    coverColor: 'bg-teal-500',
    paragraphs: [
      {
        en: 'W: Hi, Sam. How is your daughter doing at school? M: Well, since I bought a smartphone for Jillian last summer, it seems the phone has become an extension of her arm and it has made it impossible for her to concentrate. That really obsesses me.',
        zh: '女：嗨，Sam。你女儿在学校怎么样？男：嗯，自从去年夏天我给Jillian买了智能手机后，手机似乎已经成为她手臂的延伸，让她无法集中注意力。这真的让我很困扰。',
      },
      {
        en: "W: You are not alone in that. It is said that 95% of teenagers either own or have access to a smartphone. Some schools have put in place policies banning or controlling phone use during school hours. M: I'm all in favor of these policies.",
        zh: '女：你不是一个人有这种感觉。据说95%的青少年要么拥有要么可以使用智能手机。一些学校已经制定了禁止或控制在校使用手机的政策。男：我完全支持这些政策。',
      },
      {
        en: 'W: Yeah, more and more schools have begun doing this. A friend of mine works at school, and he told me that these policies had brought about positive changes.',
        zh: '女：是的，越来越多的学校开始这样做。我的一个朋友在学校工作，他告诉我这些政策带来了积极的变化。',
      },
    ],
  },
  {
    id: 'gk2025-017',
    title: 'A Job Interview and Career Decision',
    cnTitle: '求职面试与职业决定',
    description:
      '对话讲述了Frank接到新公司Anderson High Tech的销售经理职位offer后，向现任上司Susanna说明情况。他表示虽然在现公司工作了五年很喜欢这里，但晋升无望。他希望得到内部调岗和加薪，否则将接受新offer。上司表示会尽力挽留他。',
    category: '经济',
    wordCount: 196,
    coverColor: 'bg-amber-500',
    paragraphs: [
      {
        en: "M: Hi, Susanna. I had an interview with Anderson High Tech, and they offered me the position of sales manager. I want to let you know before I make my decision. W: I'm sorry to hear that, Frank, but I appreciate you telling me before you accept the offer.",
        zh: '男：嗨，Susanna。我参加了Anderson High Tech的面试，他们给了我销售经理的职位。我想在做决定之前告诉你。女：听到这个消息我很遗憾，Frank，但我感谢你在接受offer之前告诉我。',
      },
      {
        en: 'M: I really enjoy my work here. I put in effort for five years to gain more experience, but there seems no hope of being promoted. W: What would have you decide to stay? M: I would consider staying if I could change my position. I would love working in this same department, but I would like to be doing something different. And they offered me 6% more than my present salary.',
        zh: '男：我真的很喜欢在这里工作。我花了五年时间努力积累更多经验，但似乎没有被晋升的希望。女：什么能让你决定留下来？男：如果我能调换岗位，我会考虑留下。我喜欢在同一个部门工作，但我想做一些不同的事情。而且他们给我的薪水比我现在的多6%。',
      },
      {
        en: "W: When do you have to tell them your decision? M: They want me to respond by Friday. W: Let me see. I'll talk to the human resources director and let you know on Thursday. Can you wait until then? M: That will be too late. Wednesday will be better. W: Okay, no problem. I'm going to do everything I can to keep you on board. M: I appreciate what you are doing for me.",
        zh: '女：你什么时候必须告诉他们你的决定？男：他们希望我周五之前回复。女：让我想想。我会和人力资源总监谈谈，周四给你答复。你能等到那时候吗？男：那太晚了。周三比较好。女：好的，没问题。我会尽一切努力让你留下来。男：感谢你为我做的一切。',
      },
    ],
  },
  {
    id: 'gk2025-018',
    title: 'Creative Day School Summer Camp Programs',
    cnTitle: '创意日校夏令营项目',
    description:
      'Creative Day School夏季营地介绍。学校提供两个全日制夏令营项目：Mini Camp面向4岁儿童，保持日常作息并每周至少一次实地考察；Older Summer Camp面向5至12岁儿童，包括艺术、户外游戏、游泳等活动。参加实地考察需要家长许可和活动费。',
    category: '教育',
    wordCount: 175,
    coverColor: 'bg-blue-500',
    paragraphs: [
      {
        en: 'Hello everyone. Welcome to Creative Day School. This summer we provide two full time summer camp programs. Both will last the entire time the children are out of school.',
        zh: '大家好。欢迎来到Creative Day School。今年夏天我们提供两个全日制夏令营项目。两个项目都将持续整个孩子们的暑假。',
      },
      {
        en: 'Our 1st summer camp is for our four year olds called minicamp. This minicamp will still have their normal everyday schedule with a lot of fun activities. At least once a week, our mini campers will go on a field trip. These field trips could consist of a day at the beach or exploring the natural museum.',
        zh: '我们的第一个夏令营面向4岁的儿童，称为minicamp。这个minicamp将保持他们正常的日常作息，并有很多有趣的活动。我们的小营员每周至少会进行一次实地考察。这些实地考察可能包括海滩一日游或参观自然博物馆。',
      },
      {
        en: 'Our older summer camp is provided for ages five through twelve. There are scheduled summer fun activities and games. The children will participate in art, outdoor play games and much more. Swimming at the nearby pool is often a weekly field trip for ages six and up. Other field trips could include bowling, a day at the movies, or a picnic in the park. Permission of parents and activity fees are required to participate in all field trips.',
        zh: '我们的大龄夏令营面向5至12岁的儿童。有安排好的夏季趣味活动和游戏。孩子们将参加艺术、户外游戏等活动。对于6岁以上的孩子，在附近游泳池游泳通常是每周的实地考察。其他实地考察可能包括保龄球、看电影或公园野餐。参加所有实地考察都需要家长许可和活动费。',
      },
      {
        en: "Now let's watch a five minute film about last year's programs.",
        zh: '现在让我们观看一段关于去年项目的五分钟影片。',
      },
    ],
  },
]

export default mockArticles
