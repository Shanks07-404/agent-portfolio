// Page, book and medal content (same copy as the Spline version).
const LIVE = 'https://agent-portfolio-jet.vercel.app';
const GH = 'https://github.com/Shanks07-404/';
const BACK = '<button data-back>Back to the loft</button>';
const PUT = '<button data-put>Put it back</button>';
const repo = (r) => '<a href="' + GH + r + '" target="_blank" rel="noopener">Open on GitHub</a>';
const ul = (xs) => '<ul>' + xs.map(x => '<li>' + x + '</li>').join('') + '</ul>';

const PAGES = {
  'Monitors': { label: 'Ask VT-3', hl: 'HL Monitors', cam: [124, 82, -98], tgt: [94, 60, -160],
    html: '<p class="k">the monitors</p><h2>Ask VT-3</h2><p>An agent that answers questions about my work from my records, and shows the steps and sources behind every answer.</p><div class="row"><a href="' + LIVE + '" target="_blank" rel="noopener">Ask a question</a>' + BACK + '</div>' },
  'Shelving': { label: 'Work', hl: 'HL Shelving', cam: [-95, 98, 75], tgt: [-95, 92, -162],
    html: '<p class="k">the shelf</p><h2>Work</h2><p>Every book is a project or an internship. Pull one out to open it.</p><p>The medals are hackathon wins. Click one to see what won it, or the trophy for all five podiums.</p><div class="row">' + BACK + '</div>' },
  'Research Zone': { label: 'Research', hl: 'HL Research Zone', cam: [125, 80, 40], tgt: [285, 86, -10],
    html: '<p class="k">the workbench</p><h2>Research</h2>' + ul(['<b>Data-integrity verification for RAG intrusion detection.</b> Keeping AI-powered network security tools trustworthy when someone tampers with the data they rely on.', '<b>Agentic AI for adaptive smart IoT.</b> A controller that learns from past incidents instead of following fixed rules.']) + '<div class="row">' + BACK + '</div>' },
  'ID Lanyard': { label: 'About', hl: 'HL ID Lanyard', cam: [43, 51, -131], tgt: [51.5, 47, -158],
    html: '<p class="k">the ID card</p><h2>About</h2><p>Computer Science at BITS Pilani Dubai, graduating 2028. Based in Sharjah, UAE.</p><p>I build ML systems and AI agents that can show their work, from data pipelines to multi-agent orchestration.</p><div class="row">' + BACK + '</div>' },
  'Telescope': { label: 'Contact', hl: 'HL Telescope', cam: [-175, 222, -40], tgt: [-60, 205, -108],
    html: '<p class="k">the telescope</p><h2>Contact</h2><p>Open to internships in the UAE, Summer 2027.</p><p>vrushank.works@gmail.com</p><div class="row"><a href="mailto:vrushank.works@gmail.com">Email me</a>' + BACK + '</div>' }
};
PAGES['Posters'] = { label: 'Things I like', hl: '', cam: [85, 150, 12], tgt: [85, 150, 264],
  html: '<p class="k">the poster wall</p><h2>Things I like</h2><p>Maths that looks good on a wall, the Moon, and the ideas behind the models I build.</p>' + ul(['Euler\'s identity and the Mandelbrot set', 'Tranquility Base, where Apollo 11 landed', 'The Lorenz attractor and the golden ratio', 'A Hohmann transfer to Mars', 'Attention, drawn as a heatmap', 'Conway\'s Game of Life']) + '<div class="row">' + BACK + '</div>' };
PAGES['Door'] = { label: 'The door', hl: '', cam: [-128, 84, 128], tgt: [-138, 60, 264],
  html: '<p class="k">the door</p><h2>Leave the loft</h2><p>The full site has every page in plain text: work, research, the VT-3 agent and how to reach me.</p><div class="row"><a href="' + LIVE + '" target="_blank" rel="noopener">Open the full site</a>' + BACK + '</div>' };
PAGES['Cat'] = { label: 'The cat', hl: '', cam: [10.2, 34, 40.4], tgt: [-16.4, 2, -2.2], mcam: [1.7, 42, 48], mtgt: [-24.8, -6, 3.2],
  html: '<p class="k">the rug</p><h2>The cat</h2><p>Asleep on the rug most of the day. Stroke her fur to pet her.</p><div class="row"><button data-feed>Slide her the bowl</button><button data-toss>Throw the yarn</button>' + BACK + '</div>' };
const ALIAS = { 'Pinboard Group': 'Research Zone' };

const BOOKS = {
  'Book TechnoCIT': { x: -213, label: 'TechnoCIT', html: '<p class="k">internship, Jun to Aug 2026</p><h2>TechnoCIT Software Solutions</h2><p>Artificial Intelligence Intern, on-site.</p>' + ul(['Multi-agent orchestration in LangGraph.js with an agent-to-agent delegation protocol, so agents hand off out-of-domain questions to specialists.', 'Backend for an enterprise AI agent builder: parses uploaded PDF and DOCX knowledge bases, generates system prompts, streams answers over SSE.', 'One LLM adapter across 7 providers, and fixes for delegation loops in the routing.', 'Enterprise SSO portal (OIDC, Keycloak) with silent token refresh.']) },
  'Book Krutanic': { x: -205, label: 'Krutanic', html: '<p class="k">internship, Jan to Mar 2026</p><h2>Krutanic Solutions</h2><p>Data Analytics and ML Trainee and Intern, remote.</p>' + ul(['Found KPIs and seasonal growth drivers in raw transaction data, and built BI dashboards for executive reporting.', 'Random Forest price-estimation pipeline on 2,500+ automotive records, with a live Streamlit dashboard.']) },
  'Book Smartlife': { x: -197, label: 'Smartlife', html: '<p class="k">internship, Sep 2025 to Feb 2026</p><h2>Smartlife Foundation</h2><p>Data Science Intern, remote.</p>' + ul(['Designed an alphanumeric encoding system to clean and normalise a 500+ record multi-vendor materials dataset.', 'Redesigned chatbot flows with multiple-choice decision logic to collect structured input for behavioural analytics.']) },
  'Book Hermes': { x: -189, label: 'Project Hermes', html: '<p class="k">project, Python</p><h2>Project Hermes</h2><p>Reads lunar elevation maps, scores terrain risk and finds safe landing zones, then makes a Safe, Divert or Abort call.</p><p>1st place at Space Week × Supernova, October 2025.</p><p class="tools">Python, Flask, OpenCV</p><div class="row">' + repo('Project-Hermes') + PUT + '</div>' },
  'Book GradScope': { x: -181, label: 'GradScope', html: '<p class="k">project, TypeScript</p><h2>GradScope</h2><p>Reverse-mode autograd written from scratch, with a live view of a neural network learning to separate data.</p><div class="row">' + repo('GradScope') + PUT + '</div>' },
  'Book FourierLens': { x: -93, label: 'FourierLens', html: '<p class="k">project, TypeScript</p><h2>FourierLens</h2><p>Fourier epicycles drawn live, and how they turn into the sin and cos features a model learns from.</p><div class="row">' + repo('FourierLens') + PUT + '</div>' },
  'Book ProjectKit': { x: -85, label: 'ProjectKit', html: '<p class="k">project, JavaScript</p><h2>ProjectKit</h2><p>Lab resource management and procurement, with a faculty safety interlock. AI-built bills of materials and QR handover.</p><p>1st place at IEEE CampusOps.</p><div class="row">' + repo('ProjectKit') + PUT + '</div>' },
  'Book Cassini': { x: -77, label: 'Cassini Vivant', html: '<p class="k">project, Python</p><h2>Cassini Vivant</h2><p>Microclimate AI for vineyards. Built at MTC ThinkAI\'26 as Team Blank, where it took 1st place.</p><p class="tools">FastAPI, React, Gemini. Runs offline.</p><div class="row">' + repo('Cassini-Vivant') + PUT + '</div>' },
  'Book vtdb': { x: -69, label: 'vtdb', html: '<p class="k">project, Go</p><h2>vtdb</h2><p>A crash-safe, single-file key-value database written from scratch with only the Go standard library. Copy-on-write Merkle B+tree, one root hash per commit.</p><div class="row">' + repo('vtdb') + PUT + '</div>' }
};
['Book TechnoCIT', 'Book Krutanic', 'Book Smartlife'].forEach(n => { BOOKS[n].html += '<div class="row">' + PUT + '</div>'; });

const MEDALS = {
  'Medal Hermes': { label: 'Space Week × Supernova', html: '<p class="k">gold medal, October 2025</p><h2>Space Week × Supernova</h2><p>1st place with Project Hermes: lunar landing-zone hazard assessment that ends in a Safe, Divert or Abort call.</p><p class="tools">Python, Flask, OpenCV</p><div class="row">' + repo('Project-Hermes') + '<button data-work>Back to the shelf</button></div>' },
  'Medal ThinkAI26': { label: 'MTC ThinkAI\'26', html: '<p class="k">gold medal, 2026</p><h2>MTC ThinkAI\'26</h2><p>1st place as Team Blank with Cassini Vivant, a microclimate AI for vineyards.</p><p class="tools">FastAPI, React, Gemini. Runs offline.</p><div class="row">' + repo('Cassini-Vivant') + '<button data-work>Back to the shelf</button></div>' },
  'Trophy': { label: 'All podiums', html: '<p class="k">the trophy</p><h2>Five podiums, four of them first</h2>' + ul(['<b>MTC ThinkAI\'26</b>, 1st. Cassini Vivant, Team Blank.', '<b>IEEE CampusOps</b>, 1st. ProjectKit.', '<b>Space Week × Supernova</b>, 1st. Project Hermes.', '<b>Space Week × Supernova</b>, 3rd. Barjeel.', '<b>ThinkAI\'24</b>, 1st. Team Noor, OCR and voice navigation.']) + '<div class="row"><button data-work>Back to the shelf</button></div>' }
};

export { LIVE, GH, PAGES, ALIAS, BOOKS, MEDALS };
