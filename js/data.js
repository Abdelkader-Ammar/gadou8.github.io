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
    cv: { en: 'assets/docs/Abdelkader_Ammar__CV.pdf?v=3', fr: 'assets/docs/Ammar_Abdelkader__CV.pdf?v=2' },   // the button follows the site's language
  },

  // the chapter text and the small words around it
  copy: {
    cue: { scroll: { en: 'Scroll to open', fr: 'Défiler pour ouvrir' }, swipe: { en: 'Swipe to open', fr: 'Glisser pour ouvrir' } },
    holder: {
      title: { en: 'Identity', fr: 'Identité' },
      text: {
        en: "Fourth-year networks and telecom engineering student at INSAT, focused on *cybersecurity*, with experience in SOC analysis and identity and access management. I practise *reverse engineering* in CTFs and have a strong interest in *AI and machine learning*.",
        fr: "Étudiant en 4e année d'ingénierie Réseaux et Télécommunications à l'INSAT, orienté *cybersécurité*, avec une expérience en analyse SOC et en gestion des identités et des accès. Je pratique le *reverse engineering* en CTF et porte un intérêt marqué à l'*IA et au machine learning*.",
      },
      facts: [
        [{ en: 'Based in', fr: 'Basé à' }, { en: 'Tunis, Tunisia', fr: 'Tunis, Tunisie' }],
        [{ en: 'Field', fr: 'Domaine' }, { en: 'Cybersecurity, networks, AI', fr: 'Cybersécurité, réseaux, IA' }],
      ],
    },
    validity: { en: 'Validity', fr: 'Validité' },
    place: { en: 'Place', fr: 'Lieu' },
    certs: { en: 'Certified', fr: 'Certifié' },
    repo: { en: 'View on GitHub', fr: 'Voir sur GitHub' },
    contact: {
      title: { en: 'Next stamp: your team', fr: 'Prochain tampon : votre équipe' },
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
      entries: { en: 'VISAS', fr: 'VISAS' },
      departures: { en: 'DEPARTURES', fr: 'DÉPARTS' },
      observations: { en: 'OBSERVATIONS', fr: 'OBSERVATIONS' },
    },
    endpaper: {
      en: ['THIS PASSPORT CONTAINS 10 PAGES', 'IDENTITY, EDUCATION, EXPERIENCE, PROJECTS'],
      fr: ['CE PASSEPORT CONTIENT 10 PAGES', 'IDENTITÉ, FORMATION, EXPÉRIENCE, PROJETS'],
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
      when: { en: '4th year, in progress', fr: '4e année, en cours' },
      stamp: { shape: 'circle', top: 'INSAT · TUNIS · ENGINEERING ·', big: 'INSAT', sub: '4TH YEAR', ink: 0 } },
    { kind: { en: 'Diploma', fr: 'Baccalauréat' }, city: 'Nabeul',
      title: { en: 'Baccalaureate in Experimental Sciences', fr: 'Baccalauréat Sciences expérimentales' },
      org: { en: 'Les écoles idéales, private high school', fr: 'Les écoles idéales, lycée privé' },
      when: { en: '2023, highest distinction', fr: '2023, mention Très bien' },
      stamp: { shape: 'rect', top: 'BACCALAUREATE', big: '2023', sub: 'HIGHEST DISTINCTION', ink: 1 } },
    { kind: 'Certification', title: 'Ethical Hacker', org: 'Cisco Networking Academy', when: { en: 'CCNA track', fr: 'Parcours CCNA' },
      stamp: { shape: 'oval', top: 'CISCO NETACAD', big: 'ETHICAL HACKER', sub: 'CERTIFIED', ink: 2 } },
    { kind: 'Certification', title: 'Linux Essentials', org: 'Cisco Networking Academy, NDG', when: { en: 'CCNA track', fr: 'Parcours CCNA' },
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
      when: { en: 'July – August 2025', fr: 'Juillet – août 2025' },
      text: {
        en: "Deployed *Security Onion* (Suricata IDS, Zeek) for network security monitoring across a multi-OS virtual lab. Ran attack simulations with *SQL and command injection*, triaged the SIEM alerts and tuned the *detection rules* to catch what slipped through.",
        fr: "Déploiement de *Security Onion* (IDS Suricata, Zeek) pour la supervision réseau d'un lab virtuel multi-OS. Simulation d'attaques par *injection SQL et de commandes*, triage des alertes SIEM et ajustement des *règles de détection* pour couvrir ce qui passait inaperçu.",
      } },
    { company: 'Adactim', code: 'IAM', city: 'TUNIS',
      role: { en: 'Identity & Access Management Intern', fr: 'Stagiaire Identity & Access Management' },
      dates: { en: '03 – 31 AUG 2026', fr: '03 – 31 AOÛT 2026' },
      when: { en: 'August 2026', fr: 'Août 2026' },
      text: {
        en: "Secured a multi-tenant IOMAD/Moodle e-learning platform with centralised IAM. Federated several *Active Directory* domains into *Keycloak* over LDAPS for SSO, then integrated *OpenID Connect* for authentication, tenant isolation and *RBAC*.",
        fr: "Sécurisation d'une plateforme e-learning multi-tenant IOMAD/Moodle par une gestion centralisée des identités. Fédération de plusieurs domaines *Active Directory* dans *Keycloak* via LDAPS pour le SSO, puis intégration d'*OpenID Connect* pour l'authentification, l'isolation des tenants et le *RBAC*.",
      } },
  ],

  // each one gets a departure stamp on the travel record pages; most interesting first
  projects: [
    { code: 'LLM', repo: 'https://github.com/Abdelkader-Ammar/hybrid-llm-network-diagnosis',
      title: { en: 'Hybrid LLM agent for network diagnosis', fr: 'Agent LLM hybride pour le diagnostic réseau' },
      stack: ['Ollama', 'RAG', 'ReAct agent', 'Prompt injection', 'Containerlab', 'FRRouting'],
      points: {
        en: ['Built an agent where a local LLM proposes fault hypotheses and deterministic tools verify them on an emulated network', 'Read-only allowlist and human approval: blocked *211/211* adversarial commands and *18/18* prompt-injection attacks', 'Only setup to diagnose a fault no rule covers (BGP MD5 auth) in *80%* of runs'],
        fr: ['Agent où un LLM local propose des hypothèses de panne, vérifiées par des outils déterministes sur un réseau émulé', 'Allowlist en lecture seule et validation humaine : *211/211* commandes malveillantes et *18/18* attaques de prompt injection bloquées', 'Seule configuration à diagnostiquer une panne qu\'aucune règle ne couvre (authentification MD5 BGP) dans *80 %* des essais'],
      } },
    { code: 'WAF', repo: 'https://github.com/Abdelkader-Ammar/AI-Powered-WAF',
      title: { en: 'AI-Powered Web Application Firewall', fr: "Pare-feu applicatif web (WAF) piloté par l'IA" },
      stack: ['LightGBM', 'RoBERTa', 'OWASP Coraza', 'UEBA', 'RASP'],
      points: {
        en: ['Two-tier ML cascade (LightGBM, RoBERTa) with OWASP Coraza rules, a UEBA trust engine and RASP', 'Inline path stays *under a millisecond*; deep analysis runs asynchronously', 'Owned the *RoBERTa tier*: model, dataset streaming and async inference'],
        fr: ['Cascade ML à deux étages (LightGBM, RoBERTa) avec les règles OWASP Coraza, un moteur de confiance UEBA et du RASP', 'Chemin inline *sous la milliseconde*, analyse approfondie en asynchrone', 'Responsable du *tier RoBERTa* : modèle, streaming du dataset et inférence asynchrone'],
      } },
    { code: 'JOBS', repo: 'https://github.com/Abdelkader-Ammar/job-search-portal',
      title: { en: 'Khedma, a Tunisian job search portal', fr: "Khedma, portail tunisien de recherche d'emploi" },
      stack: ['Python', 'BeautifulSoup', 'pandas', 'scikit-learn', 'Sentence Transformers'],
      points: {
        en: ['Scraped Keejob, Tanitjobs and Farojob into *2,345* cleaned offers', 'Classified offers into 9 domains with E5-small embeddings: *91%* accuracy on a blind holdout', 'Live map of the 24 governorates that updates with every new offer'],
        fr: ['Scraping de Keejob, Tanitjobs et Farojob : *2 345* offres nettoyées', 'Classement en 9 domaines par embeddings E5-small : *91 %* d\'exactitude sur un jeu de test indépendant', 'Carte en direct des 24 gouvernorats, mise à jour à chaque nouvelle offre'],
      } },
    { code: 'CTF',
      title: { en: 'CTF player', fr: 'Joueur de CTF' },
      stack: ['Ghidra', 'IDA', 'Reverse engineering'],
      points: {
        en: ["Main category: *Reverse Engineering*", "Read disassembly and debug binaries to recover the logic hiding each flag", "Find the vulnerability, then exploit it to capture the flag"],
        fr: ["Catégorie principale : *Reverse Engineering*", "Lecture du désassemblage et debugging de binaires pour retrouver la logique cachée derrière chaque flag", "Repérer la vulnérabilité, puis l'exploiter pour récupérer le flag"],
      } },
    { code: 'ESP',
      title: { en: 'ESP32 wireless security testing', fr: "Tests de sécurité Wi-Fi avec l'ESP32" },
      stack: ['ESP32', 'Marauder', 'Wi-Fi'],
      points: {
        en: ["Turned an *ESP32* into a Wi-Fi audit tool with *Marauder* firmware", "Scanned access points and clients and captured traffic to pcap for Wireshark", "Captured a *WPA2 handshake* from my own test network with a deauthentication attack"],
        fr: ["Un *ESP32* transformé en outil d'audit Wi-Fi avec le firmware *Marauder*", "Scan des points d'accès et des clients, capture du trafic en pcap pour Wireshark", "Capture d'un *handshake WPA2* sur mon propre réseau de test via une attaque de désauthentification"],
      } },
  ],
};
