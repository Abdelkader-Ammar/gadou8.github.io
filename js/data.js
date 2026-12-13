// Everything the site says. The chapters, the stamps, the data page and the boarding passes
// are all generated from this object, so content changes happen here and nowhere else.
export const DATA = {
  person: {
    surname: 'AMMAR', given: 'ABDELKADER', no: 'AA-2026-0001',
    nationality: 'TUNISIAN', field: 'ICT ENGINEERING STUDENT', place: 'INSAT',
  },

  links: {
    github: 'https://github.com/Abdelkader-Ammar',
    email: '',   // TODO: the address to show on the site
    cv: '',      // TODO: e.g. 'assets/cv.pdf'
  },

  // stamp.shape: circle | rect | oval; stamp.ink picks one of the four ink colours
  education: [
    { kind: 'Degree', title: 'Engineering degree, Networks & Telecommunications', org: 'INSAT, National Institute of Applied Science and Technology',
      when: '4th year · present', city: 'Tunis',
      stamp: { shape: 'circle', top: 'INSAT · TUNIS · ENGINEERING ·', big: 'INSAT', sub: '4TH YEAR', ink: 0 } },
    { kind: 'Diploma', title: 'Baccalaureate in Experimental Sciences', org: 'Les écoles idéales, private high school',
      when: '2023 · highest distinction', city: 'Nabeul',
      stamp: { shape: 'rect', top: 'BACCALAUREATE', big: '2023', sub: 'HIGHEST DISTINCTION', ink: 1 } },
    { kind: 'Certification', title: 'Ethical Hacker', org: 'Cisco Networking Academy', when: 'CCNA track', city: 'Online',
      stamp: { shape: 'oval', top: 'CISCO NETACAD', big: 'ETHICAL HACKER', sub: 'CERTIFIED', ink: 2 } },
    { kind: 'Certification', title: 'Linux Essentials', org: 'Cisco Networking Academy · NDG', when: 'CCNA track', city: 'Online',
      stamp: { shape: 'circle', top: 'NDG · CISCO NETACAD · LINUX ·', big: 'LINUX', sub: 'ESSENTIALS', ink: 3 } },
    { kind: 'Certification', title: 'Switching, Routing & Wireless Essentials', org: 'Cisco Networking Academy', when: 'CCNA track', city: 'Online',
      stamp: { shape: 'rect', top: 'CISCO NETACAD', big: 'SRWE', sub: 'SWITCHING · ROUTING · WIRELESS', ink: 0 } },
    { kind: 'Certification', title: 'Introduction to Networks', org: 'Cisco Networking Academy', when: 'CCNA track', city: 'Online',
      stamp: { shape: 'oval', top: 'CISCO NETACAD', big: 'ITN', sub: 'INTRO TO NETWORKS', ink: 1 } },
  ],

  // one boarding pass each, tucked between the passport pages
  experience: [
    { company: 'Adactim', role: 'Cyber Security Analyst Intern', code: 'SOC', dates: '01 JUL – 31 AUG 2025', when: 'July → August 2025',
      notes: ['Deployed Security Onion SIEM in a multi-OS virtual lab', 'Simulated SQL and command injection attacks, then tuned the detection rules'] },
    { company: 'Adactim', role: 'Identity & Access Management Intern', code: 'IAM', dates: '03 – 31 AUG 2026', when: 'August 2026',
      notes: ['Federated several Active Directory domains through Keycloak for SSO', 'OIDC login, tenant isolation and RBAC on a multi-tenant Moodle platform'] },
  ],

  // each one gets a departure stamp on the travel record pages
  projects: [
    { code: 'WAF', title: 'AI-Powered Web Application Firewall', stack: ['LightGBM', 'RoBERTa', 'OWASP Coraza', 'UEBA', 'RASP'],
      points: ['Two-tier ML firewall that detects attacks in real time', 'Behaviour-based trust engine plus a runtime protection layer', 'Asynchronous deep analysis with adaptive block decisions'] },
    { code: 'CTF', title: 'Capture The Flag competitions', stack: ['Ghidra', 'IDA', 'Reverse engineering'],
      points: ['Reverse engineering challenges in Ghidra and IDA', 'Binary analysis, debugging and exploitation'] },
    { code: 'ESP', title: 'ESP32 wireless security testing', stack: ['ESP32', 'Marauder', 'Wi-Fi'],
      points: ['Flashed ESP32 Marauder firmware for wireless testing in a controlled lab', 'Hands-on work with embedded systems and radio'] },
    { code: 'IOT', title: 'Smart IoT thermostat', stack: ['MQTT', 'Web UI', 'Alexa'],
      points: ['MQTT thermostat with a live web dashboard', 'Temperature, humidity and air quality in real time', 'Voice control through Amazon Alexa'] },
  ],
};
