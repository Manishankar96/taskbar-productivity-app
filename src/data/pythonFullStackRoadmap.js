// Python Full Stack roadmap: every skill and its topics, in learning order.
// Added to the Learning page with the "Add Python Full Stack roadmap" button.

export const ROADMAP_KEY = "python-full-stack";

export const PYTHON_FULL_STACK_ROADMAP = [
  {
    skill: "Python Basics",
    topics: [
      "Variables and data types", "Operators", "Input and output", "Type casting",
      "Strings and string methods", "f-strings and formatting", "if / elif / else",
      "match-case", "for and while loops", "break, continue and loop else", "Lists",
      "Tuples", "Sets", "Dictionaries", "List, set and dict comprehensions",
      "Functions", "args and kwargs", "Lambda functions", "map, filter and reduce",
      "Scope: global and nonlocal", "Recursion", "Modules and packages",
      "pip and package management", "Virtual environments (venv)",
      "Exception handling (try / except / finally)", "Custom exceptions",
      "File handling: text files", "File handling: CSV", "File handling: JSON",
      "Date and time (datetime)",
    ],
  },
  {
    skill: "Python Advanced and OOP",
    topics: [
      "Classes and objects", "Constructor (__init__)", "Instance, class and static methods",
      "Inheritance and super()", "Polymorphism", "Encapsulation", "Abstraction (abc)",
      "Dunder (magic) methods", "@property", "Dataclasses", "Iterators",
      "Generators and yield", "Decorators", "Context managers (with)", "Closures",
      "Type hints and typing", "Regular expressions (re)", "collections module",
      "itertools and functools", "Logging", "Multithreading", "Multiprocessing",
      "asyncio: async and await", "Memory and garbage collection basics",
      "PEP 8 and linters (black, ruff)",
    ],
  },
  {
    skill: "DSA in Python",
    topics: [
      "Big O notation", "Arrays and strings problems", "Two pointers", "Sliding window",
      "Hashing", "Linked list", "Stack", "Queue and deque", "Recursion and backtracking",
      "Sorting algorithms", "Binary search", "Trees and BST", "Heaps (heapq)",
      "Graphs: BFS and DFS", "Dynamic programming basics",
    ],
  },
  {
    skill: "HTML",
    topics: [
      "Page structure and boilerplate", "Text tags", "Links and images", "Lists and tables",
      "Forms and input types", "Semantic tags", "Audio and video", "Accessibility basics",
      "SEO meta tags",
    ],
  },
  {
    skill: "CSS",
    topics: [
      "Selectors and specificity", "Box model", "Units, colors and fonts",
      "Display and position", "Flexbox", "Grid", "Responsive design and media queries",
      "Transitions and animations", "CSS variables", "Bootstrap", "Tailwind CSS",
    ],
  },
  {
    skill: "JavaScript",
    topics: [
      "let, const and var", "Data types", "Operators", "Conditions and loops",
      "Functions and arrow functions", "Array methods (map, filter, reduce)",
      "Objects and destructuring", "Spread and rest", "Template literals",
      "DOM manipulation", "Events", "Scope, hoisting and closures", "this keyword",
      "Classes and prototypes", "Modules (import / export)", "JSON", "Promises",
      "async / await", "Fetch API", "Error handling", "localStorage and sessionStorage",
      "ES6+ features",
    ],
  },
  {
    skill: "TypeScript",
    topics: [
      "Basic types", "Interfaces and type aliases", "Union and literal types", "Generics",
      "TypeScript with React",
    ],
  },
  {
    skill: "React",
    topics: [
      "Creating a project with Vite", "JSX", "Components", "Props", "useState", "Events",
      "Conditional rendering", "Lists and keys", "Controlled forms", "useEffect", "useRef",
      "useContext", "useReducer", "useMemo and useCallback", "Custom hooks",
      "React Router", "Protected routes", "API calls (fetch and axios)", "Redux Toolkit",
      "Lazy loading and Suspense", "Error boundaries", "Styling (CSS modules, Tailwind)",
      "Build and deploy",
    ],
  },
  {
    skill: "SQL and Databases",
    topics: [
      "Database concepts", "SQL vs NoSQL", "CREATE, ALTER and DROP",
      "INSERT, UPDATE and DELETE", "SELECT and WHERE", "ORDER BY and LIMIT",
      "Aggregate functions, GROUP BY and HAVING", "Joins", "Subqueries",
      "Constraints (primary key, foreign key, unique)", "Normalization", "Indexes", "Views",
      "Transactions and ACID", "Stored procedures and triggers", "Window functions",
      "Connecting Python to a database (psycopg2)", "MongoDB basics",
    ],
  },
  {
    skill: "Django",
    topics: [
      "MVT architecture", "Creating a project and apps", "settings.py", "URL routing",
      "Function-based views", "Class-based views", "Templates and template language",
      "Static and media files", "Models and fields", "Migrations",
      "ORM queries (filter, get, Q, F)", "Relationships (ForeignKey, ManyToMany, OneToOne)",
      "Admin panel", "Forms and ModelForms", "Form validation",
      "Login, logout and register", "Permissions and groups", "Custom user model",
      "Sessions and cookies", "Messages framework", "Middleware", "Signals",
      "File uploads", "Pagination", "Sending email", "Caching",
      "Security (CSRF, XSS, SQL injection)", "Environment variables",
      "Celery and background tasks", "Django Channels (WebSockets)", "Testing in Django",
    ],
  },
  {
    skill: "Django REST Framework",
    topics: [
      "REST principles", "HTTP methods and status codes", "Serializers", "ModelSerializer",
      "APIView", "Generic views", "ViewSets and routers", "Token authentication",
      "JWT authentication (simplejwt)", "Permissions", "Filtering, search and ordering",
      "Pagination", "Throttling", "CORS (django-cors-headers)", "API docs (Swagger)",
      "API versioning", "File upload API",
    ],
  },
  {
    skill: "Flask",
    topics: [
      "Routing", "Jinja2 templates", "Forms (WTForms)", "Flask-SQLAlchemy", "Blueprints",
      "Flask-Login", "REST API with Flask",
    ],
  },
  {
    skill: "FastAPI",
    topics: [
      "Running with Uvicorn", "Path and query parameters", "Pydantic models",
      "Request and response models", "Dependency injection", "SQLAlchemy with FastAPI",
      "Alembic migrations", "OAuth2 and JWT", "Async endpoints", "Background tasks",
      "Automatic API docs", "WebSockets",
    ],
  },
  {
    skill: "Full Stack Integration",
    topics: [
      "React with a Django API", "Axios and interceptors", "JWT login flow in React",
      "Protected routes with an API", "CORS setup", "File upload from front end to back end",
      "Environment configs (dev and production)", "Error handling across front end and back end",
      "Real-time features (WebSockets)",
    ],
  },
  {
    skill: "Testing",
    topics: [
      "unittest", "pytest", "Fixtures and mocking", "Django and DRF API tests",
      "Test coverage", "API testing with Postman", "React testing (Jest, Testing Library)",
      "End-to-end tests (Playwright, Selenium)",
    ],
  },
  {
    skill: "Git and GitHub",
    topics: [
      "init, add and commit", "Branches and merge", "Merge conflicts", "push and pull",
      "Pull requests", ".gitignore", "stash, rebase and reset", "GitHub Actions basics",
    ],
  },
  {
    skill: "Tools and Linux",
    topics: [
      "Command line basics", "File permissions", "Debugging (pdb)",
      "requirements.txt and poetry", "Postman",
    ],
  },
  {
    skill: "Deployment and DevOps",
    topics: [
      "How the web works (HTTP, DNS, hosting)", "Gunicorn and Uvicorn", "Nginx", "Docker",
      "Dockerfile and docker-compose", "Secrets and environment variables",
      "Static files in production (WhiteNoise)", "Deploying on Render or Railway",
      "AWS basics (EC2, S3, RDS)", "CI/CD with GitHub Actions", "Domain and HTTPS",
      "Logging and monitoring",
    ],
  },
  {
    skill: "Security and Performance",
    topics: [
      "OWASP Top 10", "Password hashing", "HTTPS", "Rate limiting",
      "Query optimization (select_related, prefetch_related)", "Caching with Redis",
    ],
  },
  {
    skill: "System Design Basics",
    topics: [
      "Client-server model", "Monolith vs microservices", "Scaling", "Load balancer",
      "Caching", "Message queues", "Database design",
    ],
  },
  {
    skill: "Projects and Job Prep",
    topics: [
      "Resume", "GitHub profile", "Interview questions: Python", "Interview questions: Django",
      "Interview questions: SQL", "Interview questions: React", "Mock interviews",
    ],
  },
];

export const ROADMAP_TOPIC_COUNT = PYTHON_FULL_STACK_ROADMAP.reduce(
  (sum, group) => sum + group.topics.length,
  0
);

const keyOf = (skill, name) =>
  `${String(skill).trim().toLowerCase()}|${String(name).trim().toLowerCase()}`;

// New Learning topics for every roadmap item the user does not have yet.
export function buildRoadmapTopics(existingTopics = [], now = new Date()) {
  const have = new Set(existingTopics.map((t) => keyOf(t.skill || "", t.name || "")));
  const stamp = now.toISOString();
  const base = now.getTime();
  const added = [];

  PYTHON_FULL_STACK_ROADMAP.forEach((group, groupIndex) => {
    group.topics.forEach((name, topicIndex) => {
      if (have.has(keyOf(group.skill, name))) return;
      added.push({
        id: `${ROADMAP_KEY}-${base}-${groupIndex}-${topicIndex}`,
        name,
        skill: group.skill,
        status: "remaining",
        timeSpent: 0,
        plannedDate: "",
        roadmap: ROADMAP_KEY,
        order: groupIndex * 100 + topicIndex,
        updatedAt: stamp,
      });
    });
  });

  return added;
}
