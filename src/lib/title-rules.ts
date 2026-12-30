/** Sorts job titles into the calculator's departments with plain rules: free, and nothing outside can fail. */

const WORD: Record<string, string> = {
  sr: "senior",
  snr: "senior",
  jr: "junior",
  mgr: "manager",
  mngr: "manager",
  vp: "vice president",
  svp: "senior vice president",
  evp: "executive vice president",
  dir: "director",
  asst: "assistant",
  eng: "engineer",
  exec: "executive",
  coord: "coordinator",
  rep: "representative",
  acct: "account",
};

/** Lower case, no punctuation, abbreviations spelled out. The n8n lookup workflow writes titles the same way. */
export const normalTitle = (title: string) =>
  title
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((w) => WORD[w] ?? w)
    .join(" ");

// Top to bottom, first match wins.
const RULES: [dept: string, title: RegExp][] = [
  [
    "dept_estimating",
    /\b(estimat\w*|quantity surveyor|cost engineer|(pricing|quot\w+) (analyst|manager|specialist))\b/,
  ],
  ["dept_legal", /\b(legal|lawyer|attorney|counsel|paralegal|compliance|risk|regulatory|privacy|clo)\b/],
  [
    "dept_hr",
    /\b(hr|hris|hrbp|human resources?|recruit\w*|talent|people (operations|ops|partner|manager|team|business)|head of people|payroll and benefits|benefits|learning and development|chro)\b/,
  ],
  [
    "dept_finance",
    /\b(financ\w*|account(ant|ants|ing)|accounts (payable|receivable)|payroll|controller|comptroller|bookkeep\w*|treasur\w*|tax|audit\w*|cfo|fp and a|billing|loan\w*|credit|underwrit\w*)\b/,
  ],
  [
    "dept_customer_service",
    /\b(customer (service|support|success|care|experience|champion)|client (service\w*|support|success)|technical support|support (specialist|engineer|agent|representative|manager|lead)|call cent(er|re)|contact cent(er|re)|teller)\b/,
  ],
  [
    "dept_marketing",
    /\b(marketing|marketer|brand\w*|communications?|content|seo|sem|social media|public relations|pr|copywriter|creative|advertising|media|growth|editor\w*|cmo|campaign\w*|search engine optimization|graphic design\w*|demand generation)\b/,
  ],
  [
    "dept_sales",
    /\b(sales\w*|telesales|business development|account (executive|manager|director|management)|(bid|tender) manager|partnerships?|revenue|sdr|bdr|cro|presales|key account\w*)\b/,
  ],
  [
    "dept_engineering",
    /\b(software|front ?end|back ?end|full ?stack|applied ai|data warehouse)\b.*\bengineer\w*|\bengineer\w* (front|back) ?end\b/,
  ],
  [
    "dept_it",
    /\b(it|information (technology|security|systems)|software|developer|programmer|devops|sre|cloud|data|database|network|systems? (administrator|engineer|analyst)|security (engineer|analyst|architect)|cyber\w*|help ?desk|full ?stack|front ?end|back ?end|web|infrastructure|salesforce|cto|cio|ciso|machine learning|ai|analytics|qa|java|python)\b/,
  ],
  [
    "dept_engineering",
    /\b(engineer\w*|r d|research\w*|scientist|design\w*|product|technical|architect|cad|laborator\w*|ux|ui|innovation)\b/,
  ],
  [
    "dept_admin",
    /\b(administrat(or|ive|ion)|admin|(executive|personal|office) assistant|secretary|receptionist|office (manager|staff|coordinator)|assistant|coordinator|scrum master|project (coordinator|administrator|manager)|program manager|clerk|data entry)\b/,
  ],
  [
    "dept_operations",
    /\b(operations?|production|manufactur\w*|supply chain|logistics?|warehouse|plant|quality|procurement|purchasing|buyer|planner|field|technician|mechanic|driver|dispatch\w*|maintenance|operator|assembl\w*|machinist|facilities|installer|foreman|superintendent|inventory|shipping|coo|safety)\b/,
  ],
  [
    "dept_management",
    /\b(ceo|chief executive\w*|chief of staff|(co )?founder|owner|president|managing director|general manager|(managing )?partner|chair\w*|board|director|principal|executive|head|manager|management trainee|team lead)\b/,
  ],
];

/** The department for a job title written by normalTitle(); "dept_other" when it is unclear. */
export const departmentOf = (title: string) => RULES.find(([, re]) => re.test(title))?.[0] ?? "dept_other";
