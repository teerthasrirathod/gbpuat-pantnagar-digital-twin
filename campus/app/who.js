/* Who a person is, what each kind of person is asked, and the hostels with their wardens. Model only; the screens are in cloudui.js and app.js. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), T = A.text;
  A.ROLES = { student: ["Student", "I study here now"], alumni: ["Alumni", "I studied here"], teacher: ["Teacher", "I teach here now"], retired: ["Retired teacher", "I used to teach here"], staff: ["Staff", "I work here"] };
  A.UNI = ["Agriculture", "Technology", "Basic Sciences and Humanities", "Veterinary and Animal Sciences", "Fisheries", "Community Science", "Agribusiness Management", "Post Graduate Studies", "Horticulture", "Other"];
  A.DEGREES = ["B.Sc. Agriculture", "B.Tech", "B.V.Sc. & A.H.", "B.F.Sc.", "B.Sc. Community Science", "B.Sc. Horticulture", "M.Sc.", "M.Tech", "M.V.Sc.", "M.F.Sc.", "MBA", "MCA", "Ph.D.", "Diploma", "Other"];
  A.STUDY_YEARS = ["1st year", "2nd year", "3rd year", "4th year", "5th year", "Later"];
  // Colleges and departments as the university's own pages list them, read on 24 December 2026.
  const at = (c, l) => l.map((x) => (Array.isArray(x) ? [x[0], `https://www.gbpuat.ac.in/colleges/${c}/${x[1]}/index.html`] : [x, ""]));
  const col = (id, name, title, c, dean, depts) => ({ id, name, title, url: `https://www.gbpuat.ac.in/colleges/${c}/index.html`, dean, depts: at(c, depts) });
  A.SCHOOLS = [
    col("agriculture", "Agriculture", "College of Agriculture", "COA", "Dean, College of Agriculture", [["Agricultural Communication", "D1"], ["Agricultural Economics", "D2"], ["Agrometeorology", "D3"], ["Agronomy", "D4"], ["Entomology", "D5"], ["Food Science and Technology", "D6"], ["Genetics and Plant Breeding", "D7"], ["Horticulture", "D8"], ["Plant Pathology", "D9"], ["Soil Science", "D10"], ["Vegetable Science", "D11"]]),
    col("technology", "Technology", "College of Technology", "COT", "Dean, College of Technology", [["Civil Engineering", "D1"], ["Computer Engineering", "D2"], ["Electrical Engineering", "D3"], ["Electronics and Communication Engineering", "D4"], ["Farm Machinery and Power Engineering", "D12"], ["Industrial and Production Engineering", "D6"], ["Information Technology", "D7"], ["Irrigation and Drainage Engineering", "D12"], ["Mechanical Engineering", "D9"], ["Post Harvest Process and Food Engineering", "D12"], ["Soil and Water Conservation Engineering", "D12"]]),
    col("basic-sciences", "Basic Sciences and Humanities", "College of Basic Sciences and Humanities", "CBSH", "Dean, College of Basic Sciences and Humanities", ["Biochemistry", "Biological Sciences", "Chemistry", "Environmental Science", "Humanities and Social Sciences", "Mathematics, Statistics and Computer Science", "Microbiology", "Molecular Biology and Genetic Engineering", "Physics", "Plant Physiology"]),
    col("veterinary", "Veterinary and Animal Sciences", "College of Veterinary and Animal Sciences", "COV", "Dean, College of Veterinary and Animal Sciences", [["Animal Genetics and Breeding", "D2"], ["Animal Nutrition", "D1"], ["Livestock Production Management", "D3"], ["Livestock Products Technology", "D15"], ["Veterinary Anatomy", "D4"], ["Veterinary and Animal Husbandry Extension Education", "D14"], ["Veterinary Clinical Complex", "D16"], ["Veterinary Gynaecology and Obstetrics", "D12"], ["Veterinary Medicine", "D13"], ["Veterinary Microbiology", "D5"], ["Veterinary Parasitology", "D6"], ["Veterinary Pathology", "D7"], ["Veterinary Pharmacology and Toxicology", "D8"], ["Veterinary Physiology and Biochemistry", "D9"], ["Veterinary Public Health and Epidemiology", "D10"], ["Veterinary Surgery and Radiology", "D11"]]),
    col("fisheries", "Fisheries", "College of Fisheries", "COF", "Dean, College of Fisheries", [["Aquaculture", "D1"], ["Aquatic Environment Management", "D3"], ["Fish Harvest and Processing Technology", "D4"], ["Fisheries Extension Education", "D5"], ["Fisheries Resource Management", "D2"]]),
    col("community-science", "Community Science", "College of Community Science", "COH", "Dean, College of Community Science", [["Apparel and Textile Science", "D1"], ["Extension Education and Communication Management", "D5"], ["Food and Nutrition", "D4"], ["Human Development and Family Studies", "D3"], ["Resource Management and Consumer Science", "D2"]]),
    col("agribusiness", "Agribusiness Management", "College of Agribusiness Management", "CABM", "Dean, College of Agribusiness Management", ["Agribusiness and Rural Development", "Business Administration", "Operations and Information Systems"]),
    col("post-graduate", "Post Graduate Studies", "College of Post Graduate Studies", "COPS", "Dean, Post Graduate Studies", []),
  ];
  A.school = (id) => A.SCHOOLS.find((c) => c.id === id) || null;
  A.nameSlug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  A.collegeIndex = () => A.SCHOOLS.flatMap((c) => [{ t: c.title, s: c.depts.length ? c.depts.length + " departments" : "Post graduate studies", h: "#colleges/" + c.id, k: "colleges", w: "college dean faculty " + c.name }, ...c.depts.map(([d]) => ({ t: d, s: c.title, h: `#colleges/${c.id}?d=${A.nameSlug(d)}`, k: "colleges", w: "department branch research" }))]);
  // B.Tech branches, with the college each belongs to.
  const BTECH = { "Agricultural Engineering": "Technology", "Biotechnology": "Basic Sciences and Humanities", "Civil Engineering": "Technology", "Computer Engineering": "Technology", "Electrical Engineering": "Technology", "Electronics and Communication Engineering": "Technology", "Information Technology": "Technology", "Mechanical Engineering": "Technology", "Production Engineering": "Technology" };
  const ONE = { "B.Sc. Agriculture": "Agriculture", "B.V.Sc. & A.H.": "Veterinary and Animal Sciences", "B.F.Sc.": "Fisheries", "B.Sc. Community Science": "Community Science", "MBA": "Agribusiness Management", "MCA": "Technology" };
  const only = { "M.Tech": "Technology", "M.V.Sc.": "Veterinary and Animal Sciences", "M.F.Sc.": "Fisheries" };
  // What to pick a branch or department from, in groups. Empty: this degree has none, or it is not known here.
  A.deptGroups = (degree) => {
    if (degree === "B.Tech") return [["B.Tech branches", Object.keys(BTECH)]];
    if (ONE[degree] || ["B.Sc. Horticulture", "Diploma"].includes(degree)) return [];
    return A.SCHOOLS.filter((c) => c.depts.length && (!only[degree] || c.name === only[degree])).map((c) => [c.name, c.depts.map((d) => d[0])]);
  };
  A.collegeFor = (degree, dept) => ONE[degree] || (degree === "B.Tech" && BTECH[dept]) || only[degree] || (A.SCHOOLS.find((c) => c.depts.some((d) => d[0] === dept)) || { name: "" }).name;
  A.OTHER = "__other";
  // The questions for each kind of person: [field, label, how it is answered, may stay empty]. "dept" also brings the college with it.
  const Q = {
    student: [["degree", "Which degree?", "degree"], ["department", "Branch or department", "dept"], ["year", "Year", A.STUDY_YEARS], ["lab", "Your lab or guide", "text", true]],
    alumni: [["degree", "Which degree did you do?", "degree"], ["department", "Branch or department", "dept", true], ["to_year", "Which year did you finish?", "year"], ["lab", "Your lab or professor", "text", true], ["work", "What do you do now?", "text", true]],
    teacher: [["department", "Department", "dept"], ["work", "Your post", "text", true], ["lab", "Your lab", "text", true]],
    retired: [["department", "Department", "dept"], ["from_year", "Taught from (year)", "year", true], ["to_year", "Until (year)", "year", true], ["lab", "Your lab", "text", true]],
    staff: [["department", "Which office or section?", "text"], ["work", "Your work", "text", true]],
  };
  A.questions = (role) => Q[role] || [];
  A.needsConfirm = (role) => ["teacher", "retired", "staff"].includes(role);
  // Typed answers -> what is saved, or the first thing missing in words.
  A.readWho = (role, v, now = new Date().getFullYear()) => {
    if (!Q[role]) return { error: "Choose who you are." };
    const p = { role, degree: "", department: "", lab: "", work: "", from_year: null, to_year: null, college: "", year: "", listed: true }, miss = (label) => ({ error: "Answer: " + label.replace(/\?$/, "") + "." });
    for (const [f, label, how, free] of Q[role]) {
      if (how === "dept") {
        const need = !free && (!p.degree || A.deptGroups(p.degree).length > 0), d = T(v.department === A.OTHER ? v.department_other : v.department, 80);
        if (!d && need) return { error: p.degree === "B.Tech" ? "Choose your B.Tech branch." : "Choose your department." };
        p.department = d; p.college = A.collegeFor(p.degree, d) || (A.UNI.includes(v.college) ? v.college : "");
        if (!p.college) return { error: "Choose your college." };
        continue;
      }
      const t = T(v[f], f === "degree" ? 40 : 80);
      if (!t) { if (free) continue; return miss(label); }
      if (how === "year") { const n = Number(t); if (!Number.isInteger(n) || n < 1960 || n > now + 1) return { error: `Write a year between 1960 and ${now + 1}.` }; p[f] = n; }
      else if (how === "degree" ? !A.DEGREES.includes(t) : Array.isArray(how) && !how.includes(t)) return miss(label); else p[f] = t;
    }
    if (p.from_year && p.to_year && p.from_year > p.to_year) return { error: "The first year comes after the last one." };
    if (role === "alumni") p.year = "Class of " + p.to_year; else if (role !== "student") p.year = A.ROLES[role][0];
    if (role === "staff") p.college = "University office";
    if (["public", "private"].includes(v.seen_as)) p.seen_as = v.seen_as;
    return { profile: p };
  };
  // Older accounts said only a year; it tells who most of them are.
  A.guessRole = (p) => (p.role || (p.year === "Teacher" ? "teacher" : p.year === "Staff" ? "staff" : p.year ? "student" : ""));

  // Hostels. From the Dean Student Welfare page of gbpuat.ac.in, read on 24 December 2026. Only the warden's published number and the
  // hostel's own mailbox are kept, not private mailboxes. `differs`: the university's other wardens page gives another name or number.
  const TECH = "Dean, College of Technology", AG = "Dean, College of Agriculture", CS = "Dean, College of Community Science", VET = "Dean, College of Veterinary and Animal Sciences", PGS = "Dean, Post Graduate Studies", FISH = "Dean, College of Fisheries", W = (s) => `warden.${s}.gbpuat@gmail.com`;
  A.HOSTEL_SOURCE = "https://www.gbpuat.ac.in/directorates/student_welfare/index.html";
  A.OFFICERS = { [TECH]: ["Dr. Lokesh Varshney", "05944233338"], [AG]: ["Dr. Anil Shukla", "05944233632"], [CS]: ["Dr. Alka Goel", "05944233637"], [VET]: ["Dr. D. Kumar", "05944233347"], [PGS]: ["Dr. R.P.S. Gangwar", "05944233326"], [FISH]: ["Dr. Avdhesh Kumar", "05944233377"], "Dean, College of Agribusiness Management": ["Dr. R.S. Jadoun", "05944233884"], "Dean, College of Basic Sciences and Humanities": ["Dr. Ramesh Chandra Srivastava", ""], "Dean Student Welfare": ["Dr. Vipin Chandra Dhyani", "05944233536"] };
  A.HOSTELS = [
    ["gandhi", "Gandhi Bhawan", "Girls", "Dr. Vineeta Rathore", "9412943549", W("gab"), AG, 260],
    ["subhash", "Subhash Bhawan", "Girls", "Dr. Manisha Rani", "8375929625", W("sub"), AG, 214, 1],
    ["sarojini", "Sarojini Bhawan", "Girls", "Dr. Rashmi Panwar", "6398284141", W("sab"), CS, 261],
    ["kasturba", "Kasturba Bhawan", "Girls", "Dr. Sweta Rai", "9258058716", W("kab"), CS, 163],
    ["ambedkar", "Ambedkar Bhawan", "Girls", "Dr. Anshika Gupta", "9756161643", W("bab"), TECH, 64, 1],
    ["saraswati", "Saraswati Bhawan", "Girls", "Dr. Anshika Gupta", "9756161643", W("ssb"), TECH, 200, 1],
    ["mandakini-1", "Mandakini Bhawan I", "Girls", "Dr. Reeta Verma", "9368115471", W("mdb"), TECH, 228, 1],
    ["mandakini-2", "Mandakini Bhawan II", "Girls", "Dr. Reeta Verma", "9368115471", W("mdb"), TECH, 140, 1],
    ["yamunotri", "Yamunotri Bhawan", "Girls", "Dr. Seema Agarwal", "9756753533", W("yab"), CS, 136, 1],
    ["gangotri", "Gangotri Bhawan", "Girls", "Dr. Anita", "9411159839", W("gnb"), VET, 146, 1],
    ["golden-jubilee", "Golden Jubilee Bhawan", "Girls", "Dr. Rashmi Tewari", "9997044336", W("ghb"), "Dean, College of Basic Sciences and Humanities", 250, 1],
    ["acharya", "Acharya Bhawan", "", "Dr. Sweta Rai", "9258058716", "", "Dean Student Welfare", 60],
    ["chitranjan-1", "Chitranjan Bhawan I", "Boys", "Dr. S.K. Maurya", "9411159800", W("cb1"), AG, 220],
    ["chitranjan-2", "Chitranjan Bhawan II", "Boys", "Dr. Mukesh Pandey", "9411791572", W("cb2"), "Dean, College of Agribusiness Management", 220, 1],
    ["nehru", "Nehru Bhawan", "Boys", "Dr. Balwant Singh", "9456345269", W("neb"), VET, 198],
    ["pant", "Pant Bhawan", "Boys", "Dr. Satish Kumar", "7983941360", "pantbhawanpantnagar@gmail.com", VET, 213, 1],
    ["shastri", "Shastri Bhawan", "Boys", "Dr. B.C. Chanyal", "9012071810", W("shb"), PGS, 142, 1],
    ["vivekanand", "Vivekanand Bhawan", "Boys", "Dr. Rajesh Kumar", "9412327100", W("vvb"), FISH, 28, 1],
    ["vishvesharya", "Vishvesharya Bhawan", "Boys", "Dr. Rajiv Suman", "9411344412", "wardenvshostel@gmail.com", TECH, 255],
    ["silver-jubilee", "Silver Jubilee Bhawan", "Boys", "Dr. Manish Tiwari", "9411791599", W("sjh"), TECH, 260, 1],
    ["patel", "Patel Bhawan", "Boys", "Dr. Paras", "8476971288", W("ptb"), TECH, 300, 1],
    ["tagore", "Tagore Bhawan", "Boys", "Dr. P.K. Mishra", "6395288787", W("tab"), TECH, 300],
    ["shivalik", "Shivalik Bhawan", "Boys", "Dr. Rajeev Ranjan Kumar", "8475002232", W("slb"), PGS, 252],
    ["meenakshi", "Meenakshi Bhawan", "Boys", "Dr. Anup Kumar", "8475008886", W("meb"), FISH, 56],
    ["bipin-rawat", "General Bipin Singh Rawat Bhawan", "Boys", "Dr. Yogendra Kumar Singh", "9456610862", "", TECH, 225],
  ].map(([id, name, who, warden, phone, mail, chief, beds, differs]) => ({ id, name, who, warden, phone: "+91" + phone, mail, chief, beds, differs: !!differs }));
  A.hostel = (id) => A.HOSTELS.find((h) => h.id === id) || null;
  // Entries for the one search: "tagore", "warden tagore" and the warden's name all find it.
  A.hostelIndex = () => A.HOSTELS.map((h) => ({ t: h.name, s: "Warden " + h.warden, h: "#hostels/" + h.id, k: "hostels", w: "hostel warden chief bhawan " + h.warden + " " + h.who }));
})();
