/* Student services: links to the university's own pages, checked on 23 December 2026. The app only opens them. It never asks
   for a student ID, a password or card details, and must not start to. Each row: [title, what it is, link]. */
window.CAMPUS_SERVICES = (() => {
  "use strict";
  const U = "https://gbpuat.ac.in/", F = "https://ifmspantnagar.org/";
  return {
    checked: "23 December 2026",
    fees: {
      pay: F + "SL/FeePayment.aspx", steps: F + "SL/Downloads/Online_Fee_Payment_Instructions.pdf",
      help: [["College of Technology", "7983222026", "cotfee.gbpu@gmail.com"], ["All other colleges", "05944233327", "fee.gbpu@gmail.com"]],
      more: [["Fee structure 2026-27", "What each programme pays (PDF)", U + "student_corner/fee%20structure%202026-27.pdf"], ["Fee submitted list", "Who has paid, by programme and batch", F + "SL/PaymentCompletedList.aspx"]],
    },
    papers: [
      ["Apply for a document", "Transcript, provisional degree, migration, character, bonafide, report card and more. Fee paid online.", F + "SL/OnlineReceipt.aspx"],
      ["Print a document-fee receipt", "For documents you applied for above. Needs your student ID.", F + "SL/Print_OnlineReceipt.aspx"],
      ["Degree on DigiLocker", "Degrees from the 2016 to 2024 convocations", "https://nad.digilocker.gov.in/"],
      ["No dues form, B.Tech", "College of Technology form to print and get signed (PDF)", "https://www.gbpuat-tech.ac.in/admin/uploads/10.06.2024_nodue_form.pdf"],
      ["Leave application form", "UG, Master's and Ph.D. (PDF)", U + "student_corner/22.01.2019_application.PDF"],
    ],
    study: [
      ["Semester registration (AMS)", "Register courses, see your profile", "https://auams.gbpuat.org.in/"],
      ["How to use AMS", "Student manual (PDF)", "https://auams.gbpuat.org.in/Doc/3REFERENCEMANUAL(student).pdf"],
      ["Academic calendar", "UG and PG, latest at the top", U + "academics/index.html#calendar"],
      ["Holidays 2027", "PDF", U + "student_corner/holidaylist-2027.pdf"],
      ["Notices", "Student Corner", U + "student_corner/index.html"],
      ["College of Technology notices", "B.Tech and M.Tech", "https://www.gbpuat-tech.ac.in/news.php"],
      ["Placement notices", "Placement and Counselling", U + "directorates/placement_notice/index.html"],
      ["University scholarship form", "Asks for your Aadhaar number. Check with the DSW office that applications are open.", F + "External/ScholarshipDetail.aspx"],
      ["National Scholarship Portal", "Government of India", "https://scholarships.gov.in/"],
    ],
    library: [
      ["Library page", "Catalogue, e-books and how to get remote access", U + "facility/library/index.html"],
      ["One Nation One Subscription", "Journals", "https://www.onos.gov.in/"],
      ["Krishikosh", "Agriculture theses and books", "https://krishikosh.egranth.ac.in/"],
      ["Shodhganga", "Indian Ph.D. theses", "https://shodhganga.inflibnet.ac.in/"],
    ],
    urgent: [
      ["Any emergency", "Police, fire, ambulance", "112"],
      ["University Hospital emergency", "Open day and night", "+917500241600"],
      ["Anti-ragging helpline", "National, day and night, free", "18001805522"],
    ],
    phones: [
      ["Dean Student Welfare", "Ragging, grievances, medical insurance", "05944233536"],
      ["Security office", "", "05944233587"],
      ["Hospital office", "", "05944233504"],
      ["Library", "", "05944233557"],
      ["Registrar's office", "", "05944233640"],
      ["Controller of Examination", "", "05944312374"],
      ["University enquiry", "", "05944233349"],
    ],
    help: [
      ["Hostel wardens", "Phone list", U + "contact/wardens/index.html"],
      ["Make a complaint", "Student Grievance Redressal: how, forms and committee", U + "facility/Student_Grievance_Redressal/index.html"],
      ["All office numbers", "", U + "contact/impo_contacts/index.html"],
    ],
  };
})();
