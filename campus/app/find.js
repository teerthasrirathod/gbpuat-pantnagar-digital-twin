/* One search for the whole app: screens, official links, phone numbers and courses. The model, without DOM code. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  // [title, what it is, address, section, other words people type]
  A.SCREENS = [
    ["Exam dates", "Find yours by course code", "#exams", "exams", "exam date sheet schedule time table datesheet pariksha परीक्षा final"],
    ["Study for exams", "Outlines, mind maps, flashcards", "#learn", "learn", "syllabus outline notes cards padhai पढ़ाई revise topics"],
    ["Give a course outline", "Photo, PDF or text. It helps your whole class", "#learn/give?k=outline", "learn", "syllabus outline upload share pdf photo padhai course contents"],
    ["Give an old question paper", "Mid term, end term or pre-final papers", "#learn/give?k=paper", "learn", "previous year paper pyq question paper old pre-final prefinal mid term end term quiz upload"],
    ["Food Technology: complete guides", "Reading, daily plan, cards and tests", "#learn/class?k=food", "learn", "food tech technology afst guide notes exam study"],
    ["Tuk-tuk", "See who is coming", "../tuktuk/#student", "tuk", "auto rickshaw toto e-rickshaw ride टुक driver"],
    ["Drive a tuk-tuk", "ड्यूटी चालू करें, for drivers", "#driver", "tuk", "driver duty ड्राइवर auto"],
    ["Campus market", "Buy things, skills and services", "#market", "market", "buy purchase shop olx kharidna khareedna खरीदना kharid konali konu కొనాలి కొనడం bazaar बाज़ार second hand marketplace product"],
    ["Weather and sky", "Pantnagar now, and any time of day", "#sky", "old", "weather mausam मौसम vatavaranam వాతావరణం rain barish बारिश fog kohra कोहरा temperature sun moon sunrise sunset wind humidity"],
    ["Old Kumaon", "The designs in this app and where they come from", "#old", "old", "kumaon culture museum aipan likhai dann carpet carving vasudhara lakhudiyar ऐपण कुमाऊं संस्कृति"],
    ["Pantnagar, the rising sun", "Why the sun on the home screen is our campus map", "#sun", "old", "theme pantnagar rising sun map plan look design"],
    ["Make your own poster", "Your idea could be the next look of this app", "#next", "old", "next theme coming suggest idea poster submit look design"],
    ["Sell something", "A thing, a skill or a service", "#market/new", "market", "sell selling seller post offer lend rent teach service skill product marketplace bechna becho बेचना बेचो ammali ammu అమ్మాలి అమ్మడం"],
    ["Get something made", "Say what you want, people send offers", "#wanted/new", "market", "want wanted need make made build prototype prototyping custom order design print hire freelancer request banwana बनवाना చేయించు"],
    ["What people need", "Send an offer and earn", "#wanted", "market", "wanted bid bids bidding offer work job gig earn money freelance requests kaam काम పని"],
    ["Messages", "About market offers", "#chats", "market", "chat inbox message reply"],
    ["Fees and receipts", "Pay on the university site", "#fees", "fees", "fee pay payment receipt फीस rasid hostel mess money"],
    ["No dues", "Demo of applying once", "#dues", "dues", "clearance no dues नो ड्यूज़ pgs-13 leaving"],
    ["Shops", "Menus, prices, make an order and call", "#shops", "market", "shop shops dukan dukaan दुकान menu food canteen stationery notebook pen grocery chhoti choti badi market vendor print photocopy xerox medical call"],
    ["Ask Pantnagar", "Ask anything, small or big", "#asks", "asks", "question help पूछिए lost found"],
    ["Hostels and wardens", "Who to call", "#hostels", "hostels", "hostel bhawan warden chief warden छात्रावास हॉस्टल"],
    ["Colleges and departments", "Deans, people, projects", "#colleges", "colleges", "college department dean faculty branch research कॉलेज विभाग"],
    ["Find people", "By name, branch or skill", "#people", "people", "people students alumni teachers discover who friends"],
    ["Study groups", "Start one or join one", "#circles", "circles", "study group circle project research team club together"],
    ["My picture", "Photo or icon", "#me/icon", "me", "picture photo icon avatar dp profile"],
    ["Feedback", "Tell us what to fix or add", "#feedback", "feedback", "feedback suggestion idea bug complaint about app rating"],
    ["My page", "Skills, links, public or private", "#me/profile", "me", "profile public private skills github portfolio"],
    ["Gym and fitness", "Train at home or in a gym, muscle by muscle", "#gym", "gym", "gym fitness workout exercise muscle kasrat कसरत jim जिम vyayam వ్యాయామం biceps triceps chest abs legs flexor extensor body bodybuilding weight lifting home workout"],
    ["Gyms near campus", "Open now, timings and phone numbers", "#gym/places", "gym", "gym near timing open close number fees campus gym proforma form warden sign join girls boys women men ladkiyon ladke stadium nagla rudrapur"],
    ["My progress", "Weight, meals and body fat, kept on your phone", "#gym/track", "gym", "weight tracker body fat percentage meal planner diet food plate protein track progress vajan वजन"],
    ["Gym videos", "The best ones, in Hindi and English", "#gym/videos", "gym", "youtube video technique squat bench deadlift push up yoga hindi"],
    ["Student ID and hostel", "Once, and your hostel group opens", "#id", "id", "student id card number batch hostel group join girls boys bhawan verify roll"],
    ["Start a group", "A name, and it is open", "#circles/new", "circles", "create new group make society club hostel friends whatsapp banao"],
    ["Messages", "Write to somebody in private", "#chats", "chats", "message messages chat dm private inbox talk to person"],
    ["My photo", "Add or change your picture", "#me/icon", "me", "profile photo picture dp pic face avatar"],
    ["What is new", "Everything added lately", "#new", "leaf", "new update whats new features added notice"],
    ["Ask a senior", "How one question becomes real work", "#cases", "ask", "alumni senior mentor case study demo research problem bottleneck mission latency preprint electrode"],
    ["Discussions", "Write, reply, like", "#talk", "talk", "explore talk post tweet twitter feed photo reel video instagram alumni memories old discussion yaadein यादें"], ["Safety", "Report, block, helplines, rules", "#safety", "help", "safety safe report block ragging helpline women police cyber fraud suraksha madad"], ["Photos and reels", "Only from Pantnagar", "#photos", "photos", "explore photo reel video instagram gallery picture memories campus फोटो రీల్స్"], ["Pantnagar videos", "From YouTube", "#videos", "photos", "chakku talks youtube video instagram club society fest tour watch"], ["Reels", "Scroll through Pantnagar", "#reels", "photos", "reels shorts instagram scroll short video"], ["New post", "Words, photos or a reel", "#talk/new", "talk", "post photo reel upload share memory"],
    ["My groups", "Class, hostel, societies, alumni", "#groups", "groups", "hostel group hostels society societies clubs sports friends join class batch alumni teachers department society club batch complaint task attendance"],
    ["Phone numbers", "Emergency, hospital, wardens", "#help", "help", "emergency hospital ambulance police warden ragging security doctor मदद number call sos"],
    ["Certificates and forms", "Transcript, bonafide, leave", "#papers", "papers", "certificate bonafide character migration transcript leave degree form प्रमाण पत्र"],
    ["Registration and notices", "AMS, calendar, holidays", "#study", "study", "ams registration calendar holiday scholarship notice placement"],
    ["Library", "Journals and theses", "#library", "library", "book opac journal thesis पुस्तकालय"],
    ["Campus in 3D", "Fly over Pantnagar", "#campus", "campus", "map 3d twin walk street"],
    ["Report a problem", "Bins, lights, Wi-Fi, monkeys", "#report", "report", "complaint wifi light garbage monkey dog leak broken"],
    ["Tree tags", "Record a tree, print its QR", "#trees", "trees", "tree plant qr पेड़"], ["Food waste", "Weigh it, cook the right amount", "#food", "food", "mess food waste खाना"],
    ["Water reuse", "Estimate for one hostel", "#water", "water", "water recycle पानी"], ["Bicycles", "Lend and return", "#bikes", "bikes", "cycle bicycle साइकिल"],
    ["Notices", "News for everybody", "#news", "news", "news announcement update"], ["My account", "Name, notifications, sign out", "#me", "me", "profile password log out sign out delete notification settings"],
    ["Backup", "Save or move your lists", "#backup", "me", "export import data"], ["What is real", "What works and what is a demo", "#about", "about", "about viplav who made"],
  ].map(([t, s, h, k, w]) => ({ t, s, h, k, w }));
  const norm = (s) => String(s).toLowerCase().replace(/bhavan/g, "bhawan").replace(/wi-fi/g, "wifi");
  const words = (s) => norm(s).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  // Every typed word must begin some word of the entry. A hit in the title counts most.
  A.find = (list, q, max = 8) => {
    const need = words(q);
    if (!need.length) return [];
    return list.map((x, i) => {
      const t = words(x.t), all = [...t, ...words(x.s || ""), ...words(x.w || "")];
      if (!need.every((n) => all.some((v) => v.startsWith(n)))) return null;
      return { x, i, n: need.reduce((k, n) => k + (t.includes(n) ? 4 : t.some((v) => v.startsWith(n)) ? 3 : all.includes(n) ? 2 : 1), 0) + (norm(x.t).startsWith(norm(q).trim()) ? 3 : 0) };
    }).filter(Boolean).sort((a, b) => b.n - a.n || a.i - b.i).slice(0, max).map((r) => r.x);
  };
  A.serviceIndex = (V) => {
    const link = (k) => ([t, s, u]) => ({ t, s, h: u, k, w: "" }), call = ([t, s, n]) => ({ t, s: s || "Call", h: "tel:" + n, k: "help", w: "phone number call" });
    return [...V.papers.map(link("papers")), ...V.study.map(link("study")), ...V.library.map(link("library")), ...V.fees.more.map(link("fees")), ...V.urgent.map(call), ...V.phones.map(call)];
  };
})();
