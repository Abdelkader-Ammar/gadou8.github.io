// Everything the site says. The chapters, the stamps, the data page and the boarding passes
// are all generated from this object, so content changes happen here and nowhere else.
// Text that differs by language is written { en, fr } (see i18n.js); names, codes and tools read the same in both.
export const DATA = {
  person: {
    surname: 'AMMAR', given: 'ABDELKADER', no: 'AA2026001', place: 'INSAT',
    nationality: { en: 'TUNISIAN', fr: 'TUNISIENNE' },
    field: { en: 'ICT ENGINEERING STUDENT', fr: 'ÉTUDIANT INGÉNIEUR RT' },
    expiry: '2028-06-30',          // graduation, encoded in the MRZ
    mrzNote: 'GADOU8 SEC ML',      // the MRZ's free "personal number" slot, 14 characters at most
  },

  links: {
    github: 'https://github.com/Abdelkader-Ammar',
    email: 'abdelkaderammar220@gmail.com',
    cv: 'assets/docs/Abdelkader_Ammar_CV.pdf',
  },

  // the chapter text and the small words around it
  copy: {
    cue: { scroll: { en: 'Scroll', fr: 'Défiler' }, swipe: { en: 'Swipe', fr: 'Glisser' } },
    holder: {
      title: { en: 'Identity, issued by me.', fr: 'Identité, délivrée par mes soins.' },
      text: {
        en: "Fourth-year networks and telecom engineering student at INSAT and a cybersecurity enthusiast. I've worked on the defensive side of security, in SOC analysis and identity and access management, and reverse engineering is my favourite rabbit hole. On the side, I build machine learning projects and explore where AI meets security.",
        fr: "Étudiant en 4e année d'ingénierie Réseaux et Télécommunications à l'INSAT, passionné de cybersécurité. J'ai évolué côté défensif, entre l'analyse SOC et l'Identity & Access Management, et le reverse engineering reste mon terrain de jeu préféré. En parallèle, je mène des projets de machine learning et j'explore les liens entre IA et sécurité.",
      },
      facts: [
        [{ en: 'Based in', fr: 'Basé à' }, { en: 'Tunis, Tunisia', fr: 'Tunis, Tunisie' }],
        [{ en: 'Field', fr: 'Domaine' }, { en: 'Cybersecurity · Networks · AI', fr: 'Cybersécurité · Réseaux · IA' }],
      ],
    },
    validity: { en: 'Validity', fr: 'Validité' },
    place: { en: 'Place', fr: 'Lieu' },
    certs: { en: 'Certified.', fr: 'Certifié.' },
    repo: { en: 'View on GitHub', fr: 'Voir sur GitHub' },
    contact: {
      title: { en: 'Next stamp: your team.', fr: 'Prochain tampon : votre équipe.' },
      text: { en: 'Security, identity and networks, from Tunis. The last page is yours to fill.', fr: 'Sécurité, identité et réseaux, depuis Tunis. La dernière page vous attend.' },
      email: { en: 'Email me', fr: "M'écrire" },
      copied: { en: 'Copied', fr: 'Copié' },
      cv: { en: 'Download CV', fr: 'Télécharger le CV' },
    },
    // the big word along the bottom of the background, per spread (0 is the cover: none)
    uvWords: {
      en: ['', 'IDENTITY', 'EDUCATION', 'EXPERIENCE', 'EXPERIENCE', 'PROJECTS', 'NEXT STOP'],
      fr: ['', 'IDENTITÉ', 'FORMATION', 'EXPÉRIENCE', 'EXPÉRIENCE', 'PROJETS', 'PROCHAINE ESCALE'],
    },
    lang: { en: 'Switch to French', fr: "Passer en anglais" },
  },

  // what is printed in the passport itself
  print: {
    headers: {
      entries: { en: 'VISAS · ENTRIES', fr: 'VISAS · ENTRÉES' },
      departures: { en: 'TRAVEL RECORD · DEPARTURES', fr: 'CARNET DE VOYAGE · DÉPARTS' },
      observations: { en: 'OBSERVATIONS · ENDORSEMENTS', fr: 'OBSERVATIONS · MENTIONS' },
    },
    endpaper: {
      en: ['THIS PASSPORT CONTAINS 10 PAGES', 'IDENTITY · EDUCATION · EXPERIENCE · PROJECTS'],
      fr: ['CE PASSEPORT CONTIENT 10 PAGES', 'IDENTITÉ · FORMATION · EXPÉRIENCE · PROJETS'],
    },
    note: { en: ['Also carries an access badge:', 'github.com/Abdelkader-Ammar'], fr: ["Porte aussi un badge d'accès :", 'github.com/Abdelkader-Ammar'] },
    ticket: {
      pass: { en: 'BOARDING PASS', fr: "CARTE D'EMBARQUEMENT" },
      dates: 'Dates', cls: { en: 'Class', fr: 'Classe' }, gate: { en: 'Gate', fr: 'Porte' },
      passenger: { en: 'Passenger', fr: 'Passager' }, flight: { en: 'Flight', fr: 'Vol' }, seat: { en: 'Seat', fr: 'Siège' },
      intern: { en: 'Intern', fr: 'Stagiaire' },
    },
  },

  // stamp.shape: circle | rect | oval; stamp.ink picks one of the four ink colours
  education: [
    { kind: { en: 'Degree', fr: 'Diplôme' }, city: 'Tunis',
      title: { en: 'Engineering degree, Networks & Telecommunications', fr: 'Cycle ingénieur en Réseaux et Télécommunications' },
      org: { en: 'INSAT, National Institute of Applied Science and Technology', fr: 'INSAT, Institut National des Sciences Appliquées et de Technologie' },
      when: { en: '4th year · present', fr: '4e année · en cours' },
      stamp: { shape: 'circle', top: 'INSAT · TUNIS · ENGINEERING ·', big: 'INSAT', sub: '4TH YEAR', ink: 0 } },
    { kind: { en: 'Diploma', fr: 'Baccalauréat' }, city: 'Nabeul',
      title: { en: 'Baccalaureate in Experimental Sciences', fr: 'Baccalauréat Sciences expérimentales' },
      org: { en: 'Les écoles idéales, private high school', fr: 'Les écoles idéales, lycée privé' },
      when: { en: '2023 · highest distinction', fr: '2023 · mention Très bien' },
      stamp: { shape: 'rect', top: 'BACCALAUREATE', big: '2023', sub: 'HIGHEST DISTINCTION', ink: 1 } },
    { kind: 'Certification', title: 'Ethical Hacker', org: 'Cisco Networking Academy', when: { en: 'CCNA track', fr: 'Parcours CCNA' },
      stamp: { shape: 'oval', top: 'CISCO NETACAD', big: 'ETHICAL HACKER', sub: 'CERTIFIED', ink: 2 } },
    { kind: 'Certification', title: 'Linux Essentials', org: 'Cisco Networking Academy · NDG', when: { en: 'CCNA track', fr: 'Parcours CCNA' },
      stamp: { shape: 'circle', top: 'NDG · CISCO NETACAD · LINUX ·', big: 'LINUX', sub: 'ESSENTIALS', ink: 3 } },
    { kind: 'Certification', title: 'Switching, Routing & Wireless Essentials', org: 'Cisco Networking Academy', when: { en: 'CCNA track', fr: 'Parcours CCNA' },
      stamp: { shape: 'rect', top: 'CISCO NETACAD', big: 'SRWE', sub: 'SWITCHING · ROUTING · WIRELESS', ink: 0 } },
    { kind: 'Certification', title: 'Introduction to Networks', org: 'Cisco Networking Academy', when: { en: 'CCNA track', fr: 'Parcours CCNA' },
      stamp: { shape: 'oval', top: 'CISCO NETACAD', big: 'ITN', sub: 'INTRO TO NETWORKS', ink: 1 } },
  ],

  // one boarding pass each, tucked between the passport pages
  experience: [
    { company: 'Adactim', code: 'SOC', city: 'TUNIS',
      role: { en: 'Cyber Security Analyst Intern', fr: 'Stagiaire analyste SOC' },
      dates: { en: '01 JUL – 31 AUG 2025', fr: '01 JUIL – 31 AOÛT 2025' },
      when: { en: 'July → August 2025', fr: 'Juillet → août 2025' },
      text: {
        en: 'I deployed a Security Onion SIEM across a multi-OS lab, then attacked it myself with SQL and command injection to see what it would catch. What slipped past, I traced through the alerts and fixed in the detection rules. I learned how a SOC tells real threats from noise, and I bring the habit of testing a defence the way an attacker would.',
        fr: "J'ai déployé le SIEM Security Onion dans un lab multi-OS, puis je l'ai attaqué moi-même (injections SQL et de commandes) pour voir ce qu'il repérait. Ce qui passait sous le radar, je l'ai remonté dans les alertes et corrigé dans les règles de détection. J'y ai appris à séparer les vraies menaces du bruit, et j'en garde un réflexe : tester une défense comme le ferait un attaquant.",
      } },
    { company: 'Adactim', code: 'IAM', city: 'TUNIS',
      role: { en: 'Identity & Access Management Intern', fr: 'Stagiaire Identity & Access Management' },
      dates: { en: '03 – 31 AUG 2026', fr: '03 – 31 AOÛT 2026' },
      when: { en: 'August 2026', fr: 'Août 2026' },
      text: {
        en: 'I gave a multi-tenant Moodle platform a single front door: users from several Active Directory domains now sign in once through Keycloak, with OIDC keeping every tenant separate and roles deciding who sees what. I learned that most of identity security is deciding who gets in where, and I bring hands-on experience with federation, SSO and RBAC on a real platform.',
        fr: "J'ai offert une porte d'entrée unique à une plateforme Moodle multi-tenant : les utilisateurs de plusieurs domaines Active Directory s'authentifient une seule fois via Keycloak (SSO), OIDC isole chaque tenant et les rôles définissent qui accède à quoi. J'y ai compris que la sécurité des identités, c'est avant tout décider qui entre où, et j'apporte une vraie pratique de la fédération d'identités, du SSO et du RBAC.",
      } },
  ],

  // each one gets a departure stamp on the travel record pages; most interesting first
  projects: [
    { code: 'LLM', repo: 'https://github.com/Abdelkader-Ammar/hybrid-llm-network-diagnosis',
      title: { en: 'Hybrid LLM agent for network diagnosis', fr: 'Agent LLM hybride pour le diagnostic réseau' },
      stack: ['Ollama', 'RAG', 'ReAct agent', 'Prompt injection', 'Containerlab', 'FRRouting'],
      points: {
        en: ['A local LLM proposes hypotheses, deterministic tools check them on an emulated network', 'Read-only command allowlist, evidence-checked diagnoses and human approval for any change', 'Blocked all 211 commands of an adversarial battery; 0 of 18 prompt-injection attacks got through'],
        fr: ['Un LLM local formule des hypothèses, des outils déterministes les vérifient sur un réseau émulé', 'Garde-fous : allowlist de commandes en lecture seule, diagnostics appuyés sur des preuves, validation humaine pour toute modification', "211 commandes malveillantes bloquées sur 211 ; aucune des 18 attaques de prompt injection n'a abouti"],
      } },
    { code: 'WAF', repo: 'https://github.com/Abdelkader-Ammar/AI-Powered-WAF',
      title: { en: 'AI-Powered Web Application Firewall', fr: "Pare-feu applicatif web (WAF) piloté par l'IA" },
      stack: ['LightGBM', 'RoBERTa', 'OWASP Coraza', 'UEBA', 'RASP'],
      points: {
        en: ['Two-tier ML firewall that detects attacks in real time', 'Behaviour-based trust engine plus a runtime protection layer', 'Asynchronous deep analysis with adaptive block decisions'],
        fr: ['Pare-feu ML à deux étages qui détecte les attaques en temps réel', 'Moteur de confiance comportemental (UEBA) et protection au runtime (RASP)', 'Analyse approfondie asynchrone et décisions de blocage adaptatives'],
      } },
    { code: 'JOBS', repo: 'https://github.com/Abdelkader-Ammar/job-search-portal',
      title: { en: 'Khedma, a Tunisian job search portal', fr: "Khedma, portail tunisien de recherche d'emploi" },
      stack: ['Python', 'BeautifulSoup', 'pandas', 'scikit-learn', 'Sentence Transformers'],
      points: {
        en: ['Scrapes Keejob, Tanitjobs and Farojob into one clean dataset of 2,345 offers', 'E5-small embeddings and logistic regression sort every offer into 9 domains, 91% accurate on a blind holdout', 'A live map of Tunisia where new offers appear on their own'],
        fr: ['Scraping de Keejob, Tanitjobs et Farojob vers un dataset propre de 2 345 offres', 'Embeddings E5-small et régression logistique : chaque offre classée dans 9 domaines, 91 % de précision sur un jeu de test indépendant', "Une carte de la Tunisie en temps réel où les nouvelles offres apparaissent d'elles-mêmes"],
      } },
    { code: 'CTF',
      title: { en: 'Capture The Flag competitions', fr: 'Compétitions CTF (Capture The Flag)' },
      stack: ['Ghidra', 'IDA', 'Reverse engineering'],
      points: {
        en: ['Reverse engineering challenges in Ghidra and IDA', 'Binary analysis, debugging and exploitation'],
        fr: ['Challenges de reverse engineering sous Ghidra et IDA', 'Analyse de binaires, debugging et exploitation'],
      } },
    { code: 'ESP',
      title: { en: 'ESP32 wireless security testing', fr: "Tests de sécurité Wi-Fi avec l'ESP32" },
      stack: ['ESP32', 'Marauder', 'Wi-Fi'],
      points: {
        en: ['Flashed ESP32 Marauder firmware for wireless testing in a controlled lab', 'Hands-on work with embedded systems and radio'],
        fr: ['Flash du firmware ESP32 Marauder pour des tests sans fil en environnement contrôlé', 'Pratique concrète des systèmes embarqués et de la radio'],
      } },
  ],
};
