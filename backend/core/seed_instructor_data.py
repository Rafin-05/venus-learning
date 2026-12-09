"""Prepared instructor/mentor/course test data.

Fictional except the Safin, Rafin and Ema profiles supplied by Rafin.
"""

INSTRUCTORS = [{'full_name': 'Dr. Nusrat Jahan', 'role': 'instructor', 'is_available': True, 'image': 'mentor-01.jpg', 'email': 'mentor01@venus-test.example', 'title': 'Senior Data Science Mentor', 'expertise': 'Machine Learning, Python, Data Analysis, Model Evaluation', 'qualifications': 'PhD in Computer Science; MSc in Data Science; 9 years of teaching and industry experience; published research on predictive modelling and responsible AI.', 'bio': 'Dr. Nusrat helps learners move from basic Python to practical machine-learning projects, with special attention to clean data, honest evaluation, and clear explanation of results.', 'topics': 'Python for data science, supervised learning, model evaluation, final-year ML projects', 'hourly_rate_bdt': 1800, 'availability': 'Available'}, {'full_name': 'Md. Ariful Islam', 'role': 'instructor', 'is_available': True, 'image': 'mentor-02.jpg', 'email': 'mentor02@venus-test.example', 'title': 'Software Engineering and Algorithms Mentor', 'expertise': 'Data Structures, Algorithms, Java, System Design, Competitive Programming', 'qualifications': 'MSc in Software Engineering; BSc in Computer Science and Engineering; 8 years as a software engineer and programming instructor; experienced in technical-interview preparation.', 'bio': 'Ariful teaches problem-solving step by step, connecting data structures and algorithms with real software design and coding-interview practice.', 'topics': 'DSA, Java, recursion, graphs, dynamic programming, system-design basics', 'hourly_rate_bdt': 1500, 'availability': 'Available'}, {'full_name': 'Professor Sharmin Akter', 'role': 'instructor', 'is_available': True, 'image': 'mentor-03.jpg', 'email': 'mentor03@venus-test.example', 'title': 'Mathematics and Statistics Mentor', 'expertise': 'Calculus, Linear Algebra, Probability, Statistics, Research Methods', 'qualifications': 'PhD in Applied Mathematics; MSc in Statistics; 16 years of university teaching; supervised undergraduate and postgraduate research projects.', 'bio': 'Professor Sharmin makes difficult mathematical ideas understandable through structured examples, visual reasoning, and regular practice.', 'topics': 'Calculus, linear algebra, probability, statistical analysis, research methodology', 'hourly_rate_bdt': 1600, 'availability': 'Available'}, {'full_name': 'Tanvir Hasan Chowdhury', 'role': 'instructor', 'is_available': True, 'image': 'mentor-04.jpg', 'email': 'mentor04@venus-test.example', 'title': 'Full-Stack Web Development Mentor', 'expertise': 'React, Next.js, Django, REST APIs, PostgreSQL, Docker', 'qualifications': 'BSc in Computer Science and Engineering; 7 years building production web applications; led development of learning, commerce, and dashboard platforms.', 'bio': 'Tanvir guides learners through complete web projects, from interface design and APIs to databases, authentication, testing, and deployment.', 'topics': 'React, Next.js, Django REST Framework, PostgreSQL, Docker, capstone projects', 'hourly_rate_bdt': 1700, 'availability': 'Available'}, {'full_name': 'Farhana Rahman', 'role': 'instructor', 'is_available': True, 'image': 'mentor-05.jpg', 'email': 'mentor05@venus-test.example', 'title': 'UI/UX Design Mentor', 'expertise': 'User Research, Wireframing, Figma, Design Systems, Usability Testing', 'qualifications': 'MSc in Human-Computer Interaction; BFA in Graphic Design; 8 years designing education, finance, and mobile products; certified usability specialist.', 'bio': 'Farhana helps learners design interfaces that are attractive, accessible, and based on real user needs rather than decoration alone.', 'topics': 'Figma, UX research, mobile app design, design systems, portfolio review', 'hourly_rate_bdt': 1400, 'availability': 'Available'}, {'full_name': 'Dr. Mahmudul Karim', 'role': 'instructor', 'is_available': True, 'image': 'mentor-06.jpg', 'email': 'mentor06@venus-test.example', 'title': 'Cybersecurity and Networks Mentor', 'expertise': 'Network Security, Ethical Hacking, Linux, Cloud Security, Risk Management', 'qualifications': 'PhD in Information Security; MSc in Computer Networks; CISSP and CEH certified; 18 years across university teaching, security consulting, and infrastructure management.', 'bio': 'Dr. Karim teaches security through practical labs and defensive thinking, helping learners understand both attacks and responsible protection.', 'topics': 'Networking, Linux security, ethical hacking basics, cloud security, security projects', 'hourly_rate_bdt': 2000, 'availability': 'Available'}, {'full_name': 'Anika Chowdhury', 'role': 'instructor', 'is_available': True, 'image': 'mentor-07.jpg', 'email': 'mentor07@venus-test.example', 'title': 'English Communication and IELTS Mentor', 'expertise': 'Academic English, IELTS, Presentation Skills, Professional Writing', 'qualifications': 'MA in English Language Teaching; CELTA certified; 7 years teaching university students and professionals; specialist in speaking confidence and academic writing.', 'bio': 'Anika builds confident English communication through structured speaking practice, feedback on writing, and practical presentation training.', 'topics': 'IELTS speaking and writing, presentations, academic English, interview communication', 'hourly_rate_bdt': 1200, 'availability': 'Available'}, {'full_name': 'Md. Rezaul Karim', 'role': 'instructor', 'is_available': True, 'image': 'mentor-08.jpg', 'email': 'mentor08@venus-test.example', 'title': 'Accounting and Finance Mentor', 'expertise': 'Financial Accounting, Corporate Finance, Excel Modelling, Investment Analysis', 'qualifications': 'MBA in Finance; BBA in Accounting; Chartered Accountancy coursework completed; 11 years in corporate finance, audit support, and professional training.', 'bio': 'Rezaul connects accounting theory with business decisions, financial statements, spreadsheet models, and practical case studies.', 'topics': 'Accounting fundamentals, financial statements, corporate finance, Excel for finance', 'hourly_rate_bdt': 1300, 'availability': 'Available'}, {'full_name': 'Dr. Rumana Sultana', 'role': 'instructor', 'is_available': True, 'image': 'mentor-09.jpg', 'email': 'mentor09@venus-test.example', 'title': 'Artificial Intelligence and Research Mentor', 'expertise': 'Deep Learning, Computer Vision, Natural Language Processing, Research Writing', 'qualifications': 'PhD in Artificial Intelligence; MSc in Computer Science; 12 years of research and teaching; published work in computer vision and Bengali language technology.', 'bio': 'Dr. Rumana supports advanced learners and researchers in designing AI experiments, reading papers critically, and presenting results clearly.', 'topics': 'Deep learning, computer vision, NLP, research proposals, thesis guidance', 'hourly_rate_bdt': 2200, 'availability': 'Available'}, {'full_name': 'Sakibul Hasan', 'role': 'instructor', 'is_available': True, 'image': 'mentor-10.jpg', 'email': 'mentor10@venus-test.example', 'title': 'Digital Marketing and Entrepreneurship Mentor', 'expertise': 'Digital Marketing, Brand Strategy, SEO, Social Media, Startup Validation', 'qualifications': 'MBA in Marketing; BBA in Management; 9 years leading digital campaigns and mentoring early-stage founders; Google and Meta advertising certified.', 'bio': 'Sakibul teaches practical growth strategy, helping learners plan campaigns, measure results, and validate business ideas with real customer feedback.', 'topics': 'SEO, social-media marketing, advertising, personal branding, startup planning', 'hourly_rate_bdt': 1250, 'availability': 'Available'}, {'full_name': 'Imam Hossain Safin', 'role': 'instructor', 'is_available': True, 'image': 'mentor-11-imam-hossain-safin.jpg', 'email': 'ihsafin512@gmail.com', 'title': 'Final-Year Software Engineering Student and Mentor', 'expertise': 'Software Engineering, Web Development, Machine Learning, Data Structures, Algorithms', 'qualifications': 'Final-year BSc student in Software Engineering at Daffodil International University; completed a Machine Learning internship with FlyRank (July-October 2026); capstone developer on Venus Learning.', 'bio': 'Safin mentors learners in software engineering fundamentals, practical web development, problem-solving, and machine-learning basics, drawing on his university studies, internship experience, and capstone project work.', 'topics': 'Software engineering, web development, Python, data structures, algorithms, machine-learning basics, capstone guidance', 'hourly_rate_bdt': 800, 'availability': 'Available'}]

JUDGE = {'full_name': 'Farhana Yasmin Chowdhury', 'email': 'judge@venus-test.example', 'title': 'Course Quality Judge and Education Reviewer', 'bio': 'Farhana Yasmin Chowdhury is a fictional Bengali test judge for Venus Learning. She reviews course quality, curriculum structure, assessment fairness and learner experience, and evaluates hackathon submissions with clear, constructive feedback.', 'expertise': 'Course Quality Assurance, Curriculum Review, Assessment Design, Hackathon Judging', 'profile_pic': '/seed/instructors/judge-farhana-yasmin-chowdhury.svg'}

COURSES = [{'instructor_email': 'mentor01@venus-test.example', 'title': 'Python Data Analysis Basics', 'slug': 'python-data-analysis-basics', 'category': 'Data Science', 'level': 'beginner', 'description': 'Clean, explore and summarise real datasets with Python in short practical lessons.', 'thumbnail': '/seed/courses/python-data-analysis-basics.webp', 'icon': '🐍'}, {'instructor_email': 'mentor01@venus-test.example', 'title': 'Machine Learning Model Evaluation', 'slug': 'machine-learning-model-evaluation', 'category': 'Data Science', 'level': 'intermediate', 'description': 'Judge models honestly with validation, confusion matrices and the right metrics.', 'thumbnail': '/seed/courses/machine-learning-model-evaluation.webp', 'icon': '📈'}, {'instructor_email': 'mentor01@venus-test.example', 'title': 'Health Data Insights with Python', 'slug': 'health-data-insights-with-python', 'category': 'Health & Medicine', 'level': 'intermediate', 'description': 'Use Python and careful statistics to explore health datasets responsibly.', 'thumbnail': '/seed/courses/health-data-insights-with-python.webp', 'icon': '🩺'}, {'instructor_email': 'mentor02@venus-test.example', 'title': 'Data Structures in Java', 'slug': 'data-structures-in-java', 'category': 'Programming', 'level': 'beginner', 'description': 'Build strong Java problem-solving foundations with arrays, lists, stacks and queues.', 'thumbnail': '/seed/courses/data-structures-in-java.webp', 'icon': '🧩'}, {'instructor_email': 'mentor02@venus-test.example', 'title': 'Algorithms for Coding Exams', 'slug': 'algorithms-for-coding-exams', 'category': 'Exam Preparation', 'level': 'intermediate', 'description': 'Prepare for coding exams with searching, sorting and complexity in the right order.', 'thumbnail': '/seed/courses/algorithms-for-coding-exams.webp', 'icon': '🎯'}, {'instructor_email': 'mentor02@venus-test.example', 'title': 'Software System Design Basics', 'slug': 'software-system-design-basics', 'category': 'Engineering', 'level': 'intermediate', 'description': 'Design reliable software systems with clear components, data flow and trade-offs.', 'thumbnail': '/seed/courses/software-system-design-basics.webp', 'icon': '🏗️'}, {'instructor_email': 'mentor03@venus-test.example', 'title': 'Calculus Visual Foundations', 'slug': 'calculus-visual-foundations', 'category': 'Mathematics', 'level': 'beginner', 'description': 'See limits, derivatives and integrals visually before tackling formal problems.', 'thumbnail': '/seed/courses/calculus-visual-foundations.webp', 'icon': '∫'}, {'instructor_email': 'mentor03@venus-test.example', 'title': 'Statistics for Scientific Research', 'slug': 'statistics-for-scientific-research', 'category': 'Science', 'level': 'intermediate', 'description': 'Plan studies and interpret evidence with sound statistical reasoning.', 'thumbnail': '/seed/courses/statistics-for-scientific-research.webp', 'icon': '🔬'}, {'instructor_email': 'mentor03@venus-test.example', 'title': 'Mathematics Exam Mastery', 'slug': 'mathematics-exam-mastery', 'category': 'Exam Preparation', 'level': 'beginner', 'description': 'Revise core mathematics with timed strategies and common exam patterns.', 'thumbnail': '/seed/courses/mathematics-exam-mastery.webp', 'icon': '✏️'}, {'instructor_email': 'mentor04@venus-test.example', 'title': 'React and Next.js Web Apps', 'slug': 'react-and-next-js-web-apps', 'category': 'Programming', 'level': 'intermediate', 'description': 'Build modern React and Next.js interfaces with components, routing and data.', 'thumbnail': '/seed/courses/react-and-next-js-web-apps.webp', 'icon': '⚛️'}, {'instructor_email': 'mentor04@venus-test.example', 'title': 'Django REST APIs', 'slug': 'django-rest-apis', 'category': 'Engineering', 'level': 'intermediate', 'description': 'Create secure, well-structured Django REST APIs for real web applications.', 'thumbnail': '/seed/courses/django-rest-apis.webp', 'icon': '🔌'}, {'instructor_email': 'mentor04@venus-test.example', 'title': 'Docker Deployment Basics', 'slug': 'docker-deployment-basics', 'category': 'Engineering', 'level': 'beginner', 'description': 'Package and deploy applications consistently with Docker and Compose.', 'thumbnail': '/seed/courses/docker-deployment-basics.webp', 'icon': '🐳'}, {'instructor_email': 'mentor05@venus-test.example', 'title': 'UI/UX Design with Figma', 'slug': 'ui-ux-design-with-figma', 'category': 'Design', 'level': 'beginner', 'description': 'Design clear interfaces in Figma from wireframes to interactive prototypes.', 'thumbnail': '/seed/courses/ui-ux-design-with-figma.webp', 'icon': '🎨'}, {'instructor_email': 'mentor05@venus-test.example', 'title': 'Accessible Design for Health Apps', 'slug': 'accessible-design-for-health-apps', 'category': 'Health & Medicine', 'level': 'intermediate', 'description': 'Make health interfaces usable for everyone with accessible, calm design.', 'thumbnail': '/seed/courses/accessible-design-for-health-apps.webp', 'icon': '♿'}, {'instructor_email': 'mentor05@venus-test.example', 'title': 'Visual Storytelling for Arts and Music', 'slug': 'visual-storytelling-for-arts-and-music', 'category': 'Arts & Music', 'level': 'beginner', 'description': 'Use colour, type and layout to tell stories for art and music projects.', 'thumbnail': '/seed/courses/visual-storytelling-for-arts-and-music.webp', 'icon': '🎵'}, {'instructor_email': 'mentor06@venus-test.example', 'title': 'Cybersecurity Basics', 'slug': 'cybersecurity-basics', 'category': 'Engineering', 'level': 'beginner', 'description': 'Understand threats, passwords, phishing and practical defensive habits.', 'thumbnail': '/seed/courses/cybersecurity-basics.webp', 'icon': '🛡️'}, {'instructor_email': 'mentor06@venus-test.example', 'title': 'Linux Security Essentials', 'slug': 'linux-security-essentials', 'category': 'Programming', 'level': 'intermediate', 'description': 'Secure Linux accounts, permissions, services and updates with confidence.', 'thumbnail': '/seed/courses/linux-security-essentials.webp', 'icon': '🐧'}, {'instructor_email': 'mentor06@venus-test.example', 'title': 'Digital Safety and Cloud Risk', 'slug': 'digital-safety-and-cloud-risk', 'category': 'Personal Development', 'level': 'beginner', 'description': 'Protect your accounts and files while understanding everyday cloud risks.', 'thumbnail': '/seed/courses/digital-safety-and-cloud-risk.webp', 'icon': '☁️'}, {'instructor_email': 'mentor07@venus-test.example', 'title': 'IELTS Speaking Success', 'slug': 'ielts-speaking-success', 'category': 'Exam Preparation', 'level': 'intermediate', 'description': 'Speak fluently and organise IELTS answers with confidence under time pressure.', 'thumbnail': '/seed/courses/ielts-speaking-success.webp', 'icon': '🗣️'}, {'instructor_email': 'mentor07@venus-test.example', 'title': 'Academic English Writing', 'slug': 'academic-english-writing', 'category': 'Language', 'level': 'intermediate', 'description': 'Write clear academic paragraphs, essays and references in English.', 'thumbnail': '/seed/courses/academic-english-writing.webp', 'icon': '📝'}, {'instructor_email': 'mentor07@venus-test.example', 'title': 'Presentation Confidence', 'slug': 'presentation-confidence', 'category': 'Personal Development', 'level': 'beginner', 'description': 'Plan and deliver presentations with clear structure and calm confidence.', 'thumbnail': '/seed/courses/presentation-confidence.webp', 'icon': '🎤'}, {'instructor_email': 'mentor08@venus-test.example', 'title': 'Accounting Fundamentals', 'slug': 'accounting-fundamentals', 'category': 'Finance & Accounting', 'level': 'beginner', 'description': 'Understand transactions, ledgers and financial statements step by step.', 'thumbnail': '/seed/courses/accounting-fundamentals.webp', 'icon': '🧾'}, {'instructor_email': 'mentor08@venus-test.example', 'title': 'Excel Financial Modelling', 'slug': 'excel-financial-modelling', 'category': 'Finance & Accounting', 'level': 'intermediate', 'description': 'Build practical financial models and forecasts in Excel.', 'thumbnail': '/seed/courses/excel-financial-modelling.webp', 'icon': '📊'}, {'instructor_email': 'mentor08@venus-test.example', 'title': 'Personal Finance Basics', 'slug': 'personal-finance-basics', 'category': 'Personal Development', 'level': 'beginner', 'description': 'Budget, save and plan everyday money decisions with simple systems.', 'thumbnail': '/seed/courses/personal-finance-basics.webp', 'icon': '💰'}, {'instructor_email': 'mentor09@venus-test.example', 'title': 'Deep Learning Foundations', 'slug': 'deep-learning-foundations', 'category': 'Data Science', 'level': 'advanced', 'description': 'Understand neural networks, training and evaluation from first principles.', 'thumbnail': '/seed/courses/deep-learning-foundations.webp', 'icon': '🧠'}, {'instructor_email': 'mentor09@venus-test.example', 'title': 'Computer Vision for Science', 'slug': 'computer-vision-for-science', 'category': 'Science', 'level': 'advanced', 'description': 'Apply computer vision to scientific images and measurement problems.', 'thumbnail': '/seed/courses/computer-vision-for-science.webp', 'icon': '👁️'}, {'instructor_email': 'mentor09@venus-test.example', 'title': 'Natural Language Processing Basics', 'slug': 'natural-language-processing-basics', 'category': 'Language', 'level': 'intermediate', 'description': 'Explore how computers process text, from tokens to language models.', 'thumbnail': '/seed/courses/natural-language-processing-basics.webp', 'icon': '💬'}, {'instructor_email': 'mentor10@venus-test.example', 'title': 'Digital Marketing Foundations', 'slug': 'digital-marketing-foundations', 'category': 'Marketing', 'level': 'beginner', 'description': 'Plan digital campaigns across search, social media and content.', 'thumbnail': '/seed/courses/digital-marketing-foundations.webp', 'icon': '📣'}, {'instructor_email': 'mentor10@venus-test.example', 'title': 'SEO Essentials', 'slug': 'seo-essentials', 'category': 'Marketing', 'level': 'beginner', 'description': 'Improve search visibility with keywords, content and technical basics.', 'thumbnail': '/seed/courses/seo-essentials.webp', 'icon': '🔎'}, {'instructor_email': 'mentor10@venus-test.example', 'title': 'Startup Validation', 'slug': 'startup-validation', 'category': 'Business', 'level': 'beginner', 'description': 'Test a business idea with customers before building the full product.', 'thumbnail': '/seed/courses/startup-validation.webp', 'icon': '🚀'}, {'instructor_email': 'ihsafin512@gmail.com', 'title': 'Software Engineering Capstone Guide', 'slug': 'software-engineering-capstone-guide', 'category': 'Engineering', 'level': 'intermediate', 'description': 'Plan, build, test and present a complete software engineering capstone.', 'thumbnail': '/seed/courses/software-engineering-capstone-guide.webp', 'icon': '🛠️'}, {'instructor_email': 'ihsafin512@gmail.com', 'title': 'Web Development Portfolio Projects', 'slug': 'web-development-portfolio-projects', 'category': 'Programming', 'level': 'beginner', 'description': 'Build portfolio-ready web projects with clean structure and deployment.', 'thumbnail': '/seed/courses/web-development-portfolio-projects.webp', 'icon': '💻'}, {'instructor_email': 'ihsafin512@gmail.com', 'title': 'Machine Learning Project Basics', 'slug': 'machine-learning-project-basics', 'category': 'Data Science', 'level': 'beginner', 'description': 'Complete a small machine-learning project from data to evaluation.', 'thumbnail': '/seed/courses/machine-learning-project-basics.webp', 'icon': '🤖'}]

# Filled with verified short YouTube lessons: slug -> [(title, video_id, duration_seconds), ...]
LESSON_VIDEOS = {'academic-english-writing': [('Paragraph structure', 'sGmEJ2ppbeQ', 180),
                              ('Transitional words and phrases', 'RHdO5BDzCbc', 180),
                              ('Plagiarism myths and academic integrity', 'duXfm2W_F3U', 140)],
 'accessible-design-for-health-apps': [('Why accessibility matters', 'o2vDmDGlRz8', 132),
                                       ('Designing for older users', 'G0cRp7wFt3s', 149),
                                       ('Accessibility in healthcare products', 'xl0eWtMrkMU', 162)],
 'accounting-fundamentals': [('The accounting equation', 'twLzWucjceE', 189),
                             ('Revenue recognition', '37PPccwsYJI', 168),
                             ('Cash basis vs accrual basis', 'AMpH0MbYuQQ', 175)],
 'algorithms-for-coding-exams': [('Big-O notation', 'g2o22C3CRfU', 99),
                                 ('Binary search', 'MFhxShGxHWc', 140),
                                 ('Recursion', 'rf60MejMz3E', 100)],
 'calculus-visual-foundations': [('Average rate of change', 'U1lQbh21y1k', 140),
                                 ('Derivative direction and slope', 'CpDfay5NeCg', 171),
                                 ('Product rule', '79ngr0Bur38', 160)],
 'computer-vision-for-science': [('Imaging science: capturing light', 'TRNUTN01SEg', 136),
                                 ('Tracking and transferring facial expressions', 'mkI6qfpEJmI', 124),
                                 ('Image understanding and captioning', 'e-WB4lfg30M', 161)],
 'cybersecurity-basics': [('Insider threats', '3cgrALf45zs', 150),
                          ('Zero-day vulnerabilities', 'FDFxGLnZtoY', 182),
                          ('Audits and assessments', 'uo2Yw720mv4', 169)],
 'data-structures-in-java': [('Java primer', 'l9AzO1FMgM8', 145),
                             ('Big-O notation for data structures', 'g2o22C3CRfU', 99),
                             ('Recursion and traversal', 'rf60MejMz3E', 100)],
 'deep-learning-foundations': [('Neural networks and deep learning', 'rCWTOOgVXyE', 140),
                               ('Building with PyTorch', 'ORMx45xqWkA', 163),
                               ('Deep-learning application: image creation', 'HOLoPgTzV6g', 195)],
 'digital-marketing-foundations': [('Building an online presence', 'bAgp3mGk_0w', 186),
                                   ('Search as a marketing channel', 'Y2J7sVpmeq8', 207),
                                   ('Analyse and adapt', 'wxGyYJL8g94', 204)],
 'digital-safety-and-cloud-risk': [('Mobile device vulnerabilities', 'DRfAwwdzYpU', 203),
                                   ('Data roles and responsibilities', 'gxNi-04yP8Q', 147),
                                   ('Risk management strategies', 'pmyuWY7Pbag', 192)],
 'django-rest-apis': [('REST concepts compared with GraphQL', 'eIQh02xuVw4', 142),
                      ('API authentication', 'UBUNrFtufWo', 138),
                      ('Browser/API integration and CORS', '4KHiSt0oLJ0', 151)],
 'docker-deployment-basics': [('Linux filesystem basics', '42iQKuQodW4', 172),
                              ('Docker containers', 'Gjnup-PuquQ', 127),
                              ('Kubernetes orchestration', 'PziYflu8cB8', 126)],
 'excel-financial-modelling': [('Loan payments with PMT', 'MogM4acaxxU', 117),
                               ('Interest rate with RATE', 'oU7YsRx3Zr0', 123),
                               ('Internal rate of return with IRR', 'OJ9-PGFsnwg', 114)],
 'health-data-insights-with-python': [('Python for health-data workflows', 'x7X9w_GIm1s', 143),
                                      ('Analysing tabular health data with pandas', '8ofsE7xiGho', 178),
                                      ('Querying health datasets with DuckDB', 'uHm6FEb2Re4', 142)],
 'ielts-speaking-success': [('Lexis and vocabulary', 'LQQE2hWrl98', 162),
                            ('Grammar range and accuracy', 'Yq6IZBtM4IU', 165),
                            ('Fluency and coherence', '2SI0twnNEN8', 160)],
 'linux-security-essentials': [('Operating system security and SELinux', '4dpTyRM6BU8', 202),
                               ('Users, groups and permissions', 'FHkvlIb5U8Y', 180),
                               ('Secure SSH key login', 'L848bN2W8DA', 185)],
 'machine-learning-model-evaluation': [('Machine-learning workflow and validation', 'PeMlggyqz0Y', 154),
                                       ('Building models with TensorFlow', 'i8NETqtGHms', 159),
                                       ('Confidence intervals and evaluation claims', 'kFQbz398kII', 174)],
 'machine-learning-project-basics': [('Python for ML projects', 'x7X9w_GIm1s', 143),
                                     ('Machine-learning concepts', 'PeMlggyqz0Y', 154),
                                     ('Building a model with TensorFlow', 'i8NETqtGHms', 159)],
 'mathematics-exam-mastery': [('Evaluating trigonometric functions from a point', 'Z53Tf5gMrgg', 177),
                              ('Solving logarithmic equations', '59j0ALU3N7k', 188),
                              ('Logarithmic-equation practice', 'oqAYqT70EBQ', 208)],
 'natural-language-processing-basics': [('What NLP is', '6earJTUiHqg', 100),
                                        ('Tokens: how text is broken down', '576Pd8trWP8', 105),
                                        ('Application: chatbots', 'VHKQ2B7fb5o', 94)],
 'personal-finance-basics': [('Money principles in two minutes', 'fsaL6kXDw-M', 120),
                             ('The 50/30/20 budget', 'q2DEC3eu_Uo', 150),
                             ('Compound interest and starting early', 'rLuHHpj-5fQ', 170)],
 'presentation-confidence': [('Open a presentation strongly', 'qbq4_Swj0Gg', 162),
                             ('Body language for presenters', 'mXFIJ8Sm2N0', 177),
                             ('End a presentation clearly', 'fBO0riisOzU', 163)],
 'python-data-analysis-basics': [('Python primer', 'x7X9w_GIm1s', 143),
                                 ('Python and pandas in Excel', '8ofsE7xiGho', 178),
                                 ('Analytical SQL with DuckDB', 'uHm6FEb2Re4', 142)],
 'react-and-next-js-web-apps': [('JavaScript interactivity', 'DHjqpvDnNGE', 156),
                                ('React primer', 'Tn6-PIqc4UM', 128),
                                ('State management with Redux', '_shA5Xwe8_4', 153)],
 'seo-essentials': [('What SEO is', 'xnyJQb37RRw', 191),
                    ('How search engines work', 'BNHR6IQJGZs', 195),
                    ('Using Google Search Console', 'ONr5Z7VhNFI', 196)],
 'software-engineering-capstone-guide': [('Version control with Git', 'hwP7WQkmECE', 117),
                                         ('Software testing', 'u6QfIXgjwGQ', 136),
                                         ('Containerising with Docker', 'Gjnup-PuquQ', 127)],
 'software-system-design-basics': [('Computer networking', 'keeqnciDVOo', 137),
                                   ('Reverse proxies and load balancing', 'JKxlsvZXG7c', 125),
                                   ('Asynchronous messaging', 'NQ3fZtyXji0', 150)],
 'startup-validation': [('Map the business model', 'QoAOzMTLP5s', 140),
                        ('Check customer-value fit', 'ReM1uqmVfP0', 193),
                        ('Design validation experiments', 'cW46ySJmLD8', 185)],
 'statistics-for-scientific-research': [('Formulating an investigative question', '-xg3fpegwEo', 191),
                                        ('Identifying a census', 'apc8jmzOqzE', 151),
                                        ('Confidence intervals and claims', 'kFQbz398kII', 174)],
 'ui-ux-design-with-figma': [('Alignment and distribution', 'qQyaPqem0TA', 140),
                             ('Gradients and colour styles', 'gUb303HQSGk', 151),
                             ('Responsive constraints and layout grids', 'BsR9dKfkNuA', 135)],
 'visual-storytelling-for-arts-and-music': [('Storytelling through animation', 'PBolYhGl5_4', 128),
                                            ('Graffiti and artistic identity', 'dNPX5Jp-_FM', 141),
                                            ('Film editing and story craft', 'K4qpwGVte8Y', 145)],
 'web-development-portfolio-projects': [('HTML structure', 'ok-plXXHlWw', 154),
                                        ('CSS styling', 'OEV8gMkCHXQ', 140),
                                        ('JavaScript interactivity', 'DHjqpvDnNGE', 156)]}

LEARNERS = [{'full_name': 'Fatema Jannat', 'role': 'learner', 'image': 'learner-01.jpg', 'email': 'learner01@venus-test.example', 'password': 'TestPass-2026!', 'title': 'CSE Undergraduate Student', 'expertise': 'Python, Machine Learning, Data Analysis', 'bio': 'Fatema is a computer science student from Dhaka who enjoys learning Python and building small data projects.'}, {'full_name': 'Md. Rakibul Hasan', 'role': 'learner', 'image': 'learner-02.jpg', 'email': 'learner02@venus-test.example', 'password': 'TestPass-2026!', 'title': 'Software Engineering Student', 'expertise': 'Web Development, JavaScript, Databases', 'bio': 'Rakibul is a software engineering student interested in full-stack web development and practical project work.'}, {'full_name': 'Nusrat Jahan Mim', 'role': 'learner', 'image': 'learner-03.jpg', 'email': 'learner03@venus-test.example', 'password': 'TestPass-2026!', 'title': 'Data Science Learner', 'expertise': 'Statistics, Python, Data Visualisation', 'bio': 'Mim is learning data science step by step and enjoys turning raw data into clear charts and insights.'}, {'full_name': 'Tanvir Ahmed', 'role': 'learner', 'image': 'learner-04.jpg', 'email': 'learner04@venus-test.example', 'password': 'TestPass-2026!', 'title': 'Business Administration Student', 'expertise': 'Digital Marketing, Entrepreneurship, Finance', 'bio': 'Tanvir studies business administration and wants to learn digital marketing and startup skills.'}, {'full_name': 'Sadia Afrin', 'role': 'learner', 'image': 'learner-05.jpg', 'email': 'learner05@venus-test.example', 'password': 'TestPass-2026!', 'title': 'UI/UX Design Learner', 'expertise': 'Figma, User Research, Graphic Design', 'bio': 'Sadia is interested in user-centred design and practises creating clean mobile and web interfaces.'}, {'full_name': 'Md. Arman Hossain', 'role': 'learner', 'image': 'learner-06.jpg', 'email': 'learner06@venus-test.example', 'password': 'TestPass-2026!', 'title': 'Computer Science Student', 'expertise': 'Algorithms, Java, Competitive Programming', 'bio': 'Arman enjoys problem-solving and is preparing for coding interviews through regular algorithm practice.'}, {'full_name': 'Jannatul Ferdous', 'role': 'learner', 'image': 'learner-07.jpg', 'email': 'learner07@venus-test.example', 'password': 'TestPass-2026!', 'title': 'English and IELTS Learner', 'expertise': 'Academic English, IELTS, Presentation Skills', 'bio': 'Jannatul is improving her academic English and presentation confidence for higher studies.'}, {'full_name': 'Sakib Mahmud', 'role': 'learner', 'image': 'learner-08.jpg', 'email': 'learner08@venus-test.example', 'password': 'TestPass-2026!', 'title': 'Cybersecurity Learner', 'expertise': 'Networking, Linux, Ethical Hacking Basics', 'bio': 'Sakib is interested in computer networks and cybersecurity and learns through hands-on labs.'}, {'full_name': 'Priya Das', 'role': 'learner', 'image': 'learner-09.jpg', 'email': 'learner09@venus-test.example', 'password': 'TestPass-2026!', 'title': 'Mathematics and Statistics Student', 'expertise': 'Calculus, Probability, Statistics', 'bio': 'Priya studies mathematics and enjoys applying statistics to real-world data problems.'}, {'full_name': 'Md. Fahim Rahman', 'role': 'learner', 'image': 'learner-10.jpg', 'email': 'learner10@venus-test.example', 'password': 'TestPass-2026!', 'title': 'Accounting and Finance Learner', 'expertise': 'Accounting, Corporate Finance, Excel', 'bio': 'Fahim is learning accounting and finance to understand business reports and investment decisions.'}]

# Safin also has a separate learner account (plus-alias) so his instructor
# account above is preserved. He is intentionally not in LEARNERS: that list
# is used for course ratings, contests, hackathons and mentor sessions, and
# Safin the learner must not be auto-entered into any event.
SAFIN_LEARNER = {
    'full_name': 'Imam Hossain Safin',
    'role': 'learner',
    'image': 'learner-11-imam-hossain-safin.jpg',
    'email': 'ihsafin512+learner@gmail.com',
    'title': 'Final-Year Software Engineering Student',
    'expertise': 'Software Engineering, Web Development, Machine Learning, Data Structures, Algorithms',
    'bio': ('Imam Hossain Safin is a final-year Software Engineering student at '
            'Daffodil International University. As a Venus Learning learner he is '
            'building on his software engineering, web development, problem-solving '
            'and machine-learning skills through practical courses and Deep Focus study.'),
    'points': 2450,
    'current_streak': 12,
    'wallet_balance_bdt': 5000,
    'completed_course_slugs': [
        'python-data-analysis-basics',
        'data-structures-in-java',
        'algorithms-for-coding-exams',
        'react-and-next-js-web-apps',
        'django-rest-apis',
        'docker-deployment-basics',
        'linux-security-essentials',
        'deep-learning-foundations',
    ],
    'in_progress_course_slugs': [
        'machine-learning-model-evaluation',
        'software-system-design-basics',
        'statistics-for-scientific-research',
        'cybersecurity-basics',
        'natural-language-processing-basics',
    ],
    # One newly enrolled course from Rafin and one from Ema; both start at
    # zero progress with no certificate.
    'just_enrolled_course_slugs': [
        'rafin-full-stack-nextjs-django',
        'ema-software-testing-qa',
    ],
    'focus_badges': {30: 12, 60: 8},
}

EVENTS = [{'event_type': 'contest', 'slug': 'python-problem-solving-challenge', 'title': 'Python Problem-Solving Challenge', 'state': 'active', 'prize': 'BDT 15,000 prize pool', 'prizes': [{'position': 1, 'prize_label': 'BDT 7,000 + winner certificate'}, {'position': 2, 'prize_label': 'BDT 5,000 + runner-up certificate'}, {'position': 3, 'prize_label': 'BDT 3,000 + finalist certificate'}], 'description': 'A timed Python contest on variables, loops, functions, lists and dictionaries. Learners practise core programming logic and compete on the automatic leaderboard.', 'participation_details': 'Open to Venus Learning learners. One attempt only during the active window. Answer all 5 MCQs; the automatic leaderboard ranks by score, then earliest submission. Winners receive the prize money and certificates listed below after results are published.', 'questions': [{'id': 'q1', 'question': 'What does len([2, 4, 6]) return?', 'option_a': '2', 'option_b': '3', 'option_c': '6', 'option_d': 'Error', 'correct_answer': 'b'}, {'id': 'q2', 'question': 'Which keyword defines a function in Python?', 'option_a': 'func', 'option_b': 'define', 'option_c': 'def', 'option_d': 'lambda only', 'correct_answer': 'c'}, {'id': 'q3', 'question': 'What is the output of 2 ** 3?', 'option_a': '5', 'option_b': '6', 'option_c': '8', 'option_d': '9', 'correct_answer': 'c'}, {'id': 'q4', 'question': 'Which type is immutable?', 'option_a': 'list', 'option_b': 'dict', 'option_c': 'set', 'option_d': 'tuple', 'correct_answer': 'd'}, {'id': 'q5', 'question': 'Which loop is best when the number of repetitions is known?', 'option_a': 'for loop', 'option_b': 'while True', 'option_c': 'do loop', 'option_d': 'goto loop', 'correct_answer': 'a'}], 'poster_url': '/seed/events/python-problem-solving-challenge.svg'}, {'event_type': 'contest', 'slug': 'data-and-ai-knowledge-cup', 'title': 'Data and AI Knowledge Cup', 'state': 'upcoming', 'prize': 'BDT 20,000 prize pool', 'prizes': [{'position': 1, 'prize_label': 'BDT 10,000 + winner certificate'}, {'position': 2, 'prize_label': 'BDT 6,000 + runner-up certificate'}, {'position': 3, 'prize_label': 'BDT 4,000 + finalist certificate'}], 'description': 'Test data cleaning, statistics, machine-learning evaluation and responsible AI in a friendly knowledge cup.', 'participation_details': 'Open to Venus Learning learners when the contest starts. One attempt only. Answer all 5 MCQs; winners are ranked automatically by score and submission time and receive the listed prize money and certificates.', 'questions': [{'id': 'q1', 'question': 'What should happen before model training?', 'option_a': 'Delete all data', 'option_b': 'Clean and explore the data', 'option_c': 'Publish results', 'option_d': 'Ignore missing values', 'correct_answer': 'b'}, {'id': 'q2', 'question': 'Precision measures…', 'option_a': 'Correct positive predictions among predicted positives', 'option_b': 'All correct predictions', 'option_c': 'Training speed', 'option_d': 'Dataset size', 'correct_answer': 'a'}, {'id': 'q3', 'question': 'A test set is used to…', 'option_a': 'Train the model', 'option_b': 'Tune every parameter', 'option_c': 'Estimate performance on unseen data', 'option_d': 'Store passwords', 'correct_answer': 'c'}, {'id': 'q4', 'question': 'Which chart shows distribution?', 'option_a': 'Histogram', 'option_b': 'Pie only', 'option_c': 'Map', 'option_d': 'Timeline only', 'correct_answer': 'a'}, {'id': 'q5', 'question': 'Responsible AI includes…', 'option_a': 'Hiding bias', 'option_b': 'Checking fairness and privacy', 'option_c': 'Using leaked labels', 'option_d': 'Avoiding evaluation', 'correct_answer': 'b'}], 'poster_url': '/seed/events/data-and-ai-knowledge-cup.svg'}, {'event_type': 'contest', 'slug': 'english-and-presentation-sprint', 'title': 'English and Presentation Sprint', 'state': 'ended', 'prize': 'BDT 10,000 prize pool', 'prizes': [{'position': 1, 'prize_label': 'BDT 5,000 + winner certificate'}, {'position': 2, 'prize_label': 'BDT 3,000 + runner-up certificate'}, {'position': 3, 'prize_label': 'BDT 2,000 + finalist certificate'}], 'description': 'A completed sprint on academic English, clear structure and confident presentation choices, kept for leaderboard and result testing.', 'participation_details': 'This test contest has ended and its result is published. Learners can inspect the leaderboard and prize labels. Winners receive the listed prize money and certificates.', 'questions': [{'id': 'q1', 'question': 'A strong presentation opening should…', 'option_a': 'State the purpose clearly', 'option_b': 'Read every slide', 'option_c': 'Avoid eye contact', 'option_d': 'Use only jargon', 'correct_answer': 'a'}, {'id': 'q2', 'question': 'Which sentence is grammatically correct?', 'option_a': 'She go to class.', 'option_b': 'She goes to class.', 'option_c': 'She going class.', 'option_d': 'She gone class.', 'correct_answer': 'b'}, {'id': 'q3', 'question': 'A topic sentence mainly…', 'option_a': 'Ends the essay', 'option_b': 'Introduces the paragraph idea', 'option_c': 'Lists references', 'option_d': 'Repeats the title', 'correct_answer': 'b'}, {'id': 'q4', 'question': 'Good slides usually have…', 'option_a': 'Dense paragraphs', 'option_b': 'Clear headings and limited text', 'option_c': 'Tiny fonts', 'option_d': 'No visuals ever', 'correct_answer': 'b'}, {'id': 'q5', 'question': 'In IELTS speaking, fluency means…', 'option_a': 'Speaking without pauses ever', 'option_b': 'Speaking smoothly with natural pauses', 'option_c': 'Using memorised scripts only', 'option_d': 'Speaking very fast', 'correct_answer': 'b'}], 'poster_url': '/seed/events/english-and-presentation-sprint.svg'}, {'event_type': 'hackathon', 'slug': 'build-for-bangladesh-hackathon', 'title': 'Build for Bangladesh Hackathon', 'state': 'ended', 'prize': 'BDT 60,000 prize pool', 'prizes': [{'position': 1, 'prize_label': 'BDT 30,000 + winner certificate + mentor session'}, {'position': 2, 'prize_label': 'BDT 20,000 + runner-up certificate'}, {'position': 3, 'prize_label': 'BDT 10,000 + finalist certificate'}], 'description': 'Build a useful digital solution for learners, communities or small businesses in Bangladesh. This ended test hackathon is ready for the judge to score and rank submissions.', 'participation_details': 'Stage 1 — Preliminary idea/project submission (the only submission stage open during the active window): submit one project with a clear title and description. Put your GitHub repository link in the project/repository/demo link field and include both the GitHub link and a PDF/project document link clearly in the description. Stage 2 — Qualification/next round: qualified teams/participants continue after qualification; there is no separate Stage 2 submission form now. Stage 3 — Final project presentation/showcase: finalists present/showcase their project; venue will be announced / shown in the hackathon details. Judging: usefulness 30, technical quality 30, design/usability 20, presentation/documentation 20. The judge scores and ranks every submission, sends the result to admin, and admin publishes it. Winners receive the listed prize money and certificates.', 'questions': [], 'poster_url': '/seed/events/build-for-bangladesh-hackathon.svg'}, {'event_type': 'hackathon', 'slug': 'ai-for-learning-hackathon', 'title': 'AI for Learning Hackathon', 'state': 'active', 'prize': 'BDT 50,000 prize pool', 'prizes': [{'position': 1, 'prize_label': 'BDT 25,000 + winner certificate + mentor session'}, {'position': 2, 'prize_label': 'BDT 15,000 + runner-up certificate'}, {'position': 3, 'prize_label': 'BDT 10,000 + finalist certificate'}], 'description': 'Create an AI-supported learning tool such as a study planner, quiz helper, feedback assistant or accessible learning aid.', 'participation_details': 'Stage 1 — Preliminary idea/project submission (the only submission stage open now): submit one project title and description; put the GitHub repository link in the project/repository/demo link field and include both GitHub and PDF/project document links clearly in the description. Stage 2 — Qualification/next round: qualified teams/participants continue after qualification; there is no separate Stage 2 submission form now. Stage 3 — Final project presentation/showcase: finalists present/showcase their project; venue will be announced / shown in the hackathon details. Judging after closing: learning value 30, technical quality 30, usability 20, documentation 20. Judge scores/ranks, sends result to admin, admin publishes. Winners receive listed prize money and certificates.', 'questions': [], 'poster_url': '/seed/events/ai-for-learning-hackathon.svg'}, {'event_type': 'hackathon', 'slug': 'green-campus-innovation-hackathon', 'title': 'Green Campus Innovation Hackathon', 'state': 'upcoming', 'prize': 'BDT 40,000 prize pool', 'prizes': [{'position': 1, 'prize_label': 'BDT 20,000 + winner certificate'}, {'position': 2, 'prize_label': 'BDT 12,000 + runner-up certificate'}, {'position': 3, 'prize_label': 'BDT 8,000 + finalist certificate'}], 'description': 'Design a practical sustainability solution for a campus: waste, energy, water, transport or awareness.', 'participation_details': 'Upcoming. Stage 1 — Preliminary idea/project submission will be the only submission stage open during the active window. Prepare a GitHub repository and a PDF/project document; when submissions open, put GitHub in the project/repository/demo link field and include both links in the description. Stage 2 — Qualification/next round: qualified teams/participants continue after qualification; there is no separate Stage 2 submission form now. Stage 3 — Final project presentation/showcase: finalists present/showcase their project; venue will be announced / shown in the hackathon details. Judging: impact 30, feasibility 25, technical/design quality 25, documentation 20. Winners receive listed prize money and certificates after judge handoff and admin publication.', 'questions': [], 'poster_url': '/seed/events/green-campus-innovation-hackathon.svg'}]

# Additional ended hackathon requested for judge evaluation practice. It is
# seeded with sample-learner submissions and is ready for scoring/ranking.
EVENTS += [{
    'event_type': 'hackathon',
    'slug': 'smart-campus-solutions-hackathon',
    'title': 'Smart Campus Solutions Hackathon',
    'state': 'ended',
    'prize': 'BDT 45,000 prize pool',
    'prizes': [
        {'position': 1, 'prize_label': 'BDT 25,000 + winner certificate + mentor session'},
        {'position': 2, 'prize_label': 'BDT 12,000 + runner-up certificate'},
        {'position': 3, 'prize_label': 'BDT 8,000 + finalist certificate'},
    ],
    'description': 'Build a practical digital solution that improves campus life, study planning, accessibility, or student support. This ended test hackathon is ready for the judge to score and rank participant submissions.',
    'participation_details': 'Stage 1 — Preliminary idea/project submission (the only submission stage open during the active window): submit one project with a clear title and description. Put your GitHub repository link in the project/repository/demo link field and include both the GitHub link and a PDF/project document link clearly in the description. Stage 2 — Qualification/next round: qualified teams/participants continue after qualification; there is no separate Stage 2 submission form now. Stage 3 — Final project presentation/showcase: finalists present/showcase their project; venue will be announced / shown in the hackathon details. Judging: usefulness 30, technical quality 30, design/usability 20, presentation/documentation 20. The judge scores and ranks every submission, sends the result to admin, and admin publishes it. Winners receive the listed prize money and certificates.',
    'questions': [],
    'poster_url': '/seed/events/smart-campus-solutions-hackathon.svg',
}]

# Supplied team profiles added at Rafin's request. Like Safin, these use
# their real supplied emails/photos and are not flagged as demo accounts.
INSTRUCTORS += [
    {
        'full_name': 'Imam Hasan Rafin',
        'role': 'instructor',
        'is_available': True,
        'image': 'mentor-12-imam-hasan-rafin.jpg',
        'email': 'ihrafin01@gmail.com',
        'title': 'Final-Year Software Engineering Student and Mentor',
        'expertise': 'Software Engineering, Full-Stack Web Development, Next.js, Django, Data Structures, Algorithms, Machine Learning',
        'qualifications': 'Final-year BSc student in Software Engineering at Daffodil International University; capstone developer on Venus Learning, an AI e-learning platform built with Next.js, Django REST Framework, MySQL, Redis, Nginx and Docker.',
        'bio': 'Rafin mentors learners in practical software engineering, full-stack web development, problem-solving and capstone project work. He focuses on clear system design, clean implementation, testing, and turning university projects into complete, demonstrable products.',
        'topics': 'Software engineering, Next.js, Django REST APIs, data structures, algorithms, system design, deployment, machine-learning basics, capstone guidance',
        'hourly_rate_bdt': 900,
        'availability': 'Available',
    },
    {
        'full_name': 'Kaniz Fatema Ema',
        'role': 'instructor',
        'is_available': True,
        'image': 'mentor-13-kaniz-fatema-ema.jpg',
        'email': 'ema189@gmail.com',
        'title': 'Final-Year Software Engineering Student and Mentor',
        'expertise': 'Software Engineering, Frontend Development, React, Python, Databases, Software Testing, UI/UX Design',
        'qualifications': 'Final-year BSc student in Software Engineering at Daffodil International University; capstone team member on Venus Learning, with project experience across frontend development, databases, testing and user-centred design.',
        'bio': 'Ema mentors learners in frontend development, Python problem-solving, database design, software testing and UI/UX fundamentals. She helps students connect theory with practical coursework and build polished, well-tested project work.',
        'topics': 'React, TypeScript, Python, SQL, database design, software testing, quality assurance, UI/UX design, machine-learning basics, capstone guidance',
        'hourly_rate_bdt': 850,
        'availability': 'Available',
    },
]

COURSES += [
    {'instructor_email': 'ihrafin01@gmail.com', 'title': 'Full-Stack Development with Next.js and Django', 'slug': 'rafin-full-stack-nextjs-django', 'category': 'Programming', 'level': 'intermediate', 'description': 'Build a complete web application with a Next.js frontend, Django REST backend, authentication and deployment.', 'thumbnail': '/seed/courses/rafin-full-stack-nextjs-django.webp', 'icon': '🧑‍💻'},
    {'instructor_email': 'ihrafin01@gmail.com', 'title': 'Data Structures and Algorithms in Python', 'slug': 'rafin-data-structures-algorithms-python', 'category': 'Programming', 'level': 'intermediate', 'description': 'Master core data structures, searching, sorting, recursion and complexity analysis through Python practice.', 'thumbnail': '/seed/courses/rafin-data-structures-algorithms-python.webp', 'icon': '🧩'},
    {'instructor_email': 'ihrafin01@gmail.com', 'title': 'Software Engineering Capstone Project Lab', 'slug': 'rafin-software-engineering-capstone-lab', 'category': 'Engineering', 'level': 'intermediate', 'description': 'Plan, build, test, document and present a complete software engineering capstone project.', 'thumbnail': '/seed/courses/rafin-software-engineering-capstone-lab.webp', 'icon': '🛠️'},
    {'instructor_email': 'ihrafin01@gmail.com', 'title': 'Machine Learning for Software Engineers', 'slug': 'rafin-machine-learning-software-engineers', 'category': 'Data Science', 'level': 'intermediate', 'description': 'Apply machine-learning workflows inside real software products, from data preparation to honest model evaluation.', 'thumbnail': '/seed/courses/rafin-machine-learning-software-engineers.webp', 'icon': '🤖'},
    {'instructor_email': 'ihrafin01@gmail.com', 'title': 'System Design and Deployment Fundamentals', 'slug': 'rafin-system-design-deployment', 'category': 'Engineering', 'level': 'intermediate', 'description': 'Design reliable web systems and deploy them with reverse proxies, containers and clear operational trade-offs.', 'thumbnail': '/seed/courses/rafin-system-design-deployment.webp', 'icon': '🏗️'},
    {'instructor_email': 'ihrafin01@gmail.com', 'title': 'Django REST API Development Practice', 'slug': 'rafin-django-rest-api-practice', 'category': 'Engineering', 'level': 'intermediate', 'description': 'Design, secure, test and document production-style Django REST APIs.', 'thumbnail': '/seed/courses/rafin-django-rest-api-practice.webp', 'icon': '🔌'},
    {'instructor_email': 'ema189@gmail.com', 'title': 'Frontend Development with React and TypeScript', 'slug': 'ema-frontend-react-typescript', 'category': 'Programming', 'level': 'intermediate', 'description': 'Build maintainable React interfaces with TypeScript, components, state and accessible interaction patterns.', 'thumbnail': '/seed/courses/ema-frontend-react-typescript.webp', 'icon': '⚛️'},
    {'instructor_email': 'ema189@gmail.com', 'title': 'Python Programming and Problem Solving', 'slug': 'ema-python-problem-solving', 'category': 'Programming', 'level': 'beginner', 'description': 'Learn Python through structured problem-solving, functions, collections and small practical programs.', 'thumbnail': '/seed/courses/ema-python-problem-solving.webp', 'icon': '🐍'},
    {'instructor_email': 'ema189@gmail.com', 'title': 'Database Design and SQL Practice', 'slug': 'ema-database-design-sql', 'category': 'Engineering', 'level': 'intermediate', 'description': 'Model relational data, normalise tables and write confident SQL queries for real applications.', 'thumbnail': '/seed/courses/ema-database-design-sql.webp', 'icon': '🗄️'},
    {'instructor_email': 'ema189@gmail.com', 'title': 'Software Testing and Quality Assurance', 'slug': 'ema-software-testing-qa', 'category': 'Engineering', 'level': 'intermediate', 'description': 'Plan test cases, automate checks and improve software quality from requirements to release.', 'thumbnail': '/seed/courses/ema-software-testing-qa.webp', 'icon': '✅'},
    {'instructor_email': 'ema189@gmail.com', 'title': 'UI/UX Design for Web Applications', 'slug': 'ema-ui-ux-web-applications', 'category': 'Design', 'level': 'beginner', 'description': 'Design clear, accessible web interfaces with user flows, wireframes, prototypes and design systems.', 'thumbnail': '/seed/courses/ema-ui-ux-web-applications.webp', 'icon': '🎨'},
    {'instructor_email': 'ema189@gmail.com', 'title': 'Machine Learning Basics with Python', 'slug': 'ema-machine-learning-python', 'category': 'Data Science', 'level': 'beginner', 'description': 'Start machine learning with Python data handling, simple models and responsible evaluation.', 'thumbnail': '/seed/courses/ema-machine-learning-python.webp', 'icon': '📈'},
]

LESSON_VIDEOS.update({
    'rafin-full-stack-nextjs-django': [('React primer', 'Tn6-PIqc4UM', 128), ('REST concepts compared with GraphQL', 'eIQh02xuVw4', 142), ('Docker containers', 'Gjnup-PuquQ', 127)],
    'rafin-data-structures-algorithms-python': [('Python primer', 'x7X9w_GIm1s', 143), ('Big-O notation', 'g2o22C3CRfU', 99), ('Recursion', 'rf60MejMz3E', 100)],
    'rafin-software-engineering-capstone-lab': [('Version control with Git', 'hwP7WQkmECE', 117), ('Software testing', 'u6QfIXgjwGQ', 136), ('Containerising with Docker', 'Gjnup-PuquQ', 127)],
    'rafin-machine-learning-software-engineers': [('Python for ML projects', 'x7X9w_GIm1s', 143), ('Machine-learning workflow and validation', 'PeMlggyqz0Y', 154), ('Building a model with TensorFlow', 'i8NETqtGHms', 159)],
    'rafin-system-design-deployment': [('Computer networking', 'keeqnciDVOo', 137), ('Reverse proxies and load balancing', 'JKxlsvZXG7c', 125), ('Asynchronous messaging', 'NQ3fZtyXji0', 150)],
    'rafin-django-rest-api-practice': [('REST concepts compared with GraphQL', 'eIQh02xuVw4', 142), ('API authentication', 'UBUNrFtufWo', 138), ('Browser/API integration and CORS', '4KHiSt0oLJ0', 151)],
    'ema-frontend-react-typescript': [('JavaScript interactivity', 'DHjqpvDnNGE', 156), ('React primer', 'Tn6-PIqc4UM', 128), ('State management with Redux', '_shA5Xwe8_4', 153)],
    'ema-python-problem-solving': [('Python primer', 'x7X9w_GIm1s', 143), ('Big-O notation', 'g2o22C3CRfU', 99), ('Recursion', 'rf60MejMz3E', 100)],
    'ema-database-design-sql': [('Python primer', 'x7X9w_GIm1s', 143), ('Analytical SQL with DuckDB', 'uHm6FEb2Re4', 142), ('Python and pandas in Excel', '8ofsE7xiGho', 178)],
    'ema-software-testing-qa': [('Version control with Git', 'hwP7WQkmECE', 117), ('Software testing', 'u6QfIXgjwGQ', 136), ('Containerising with Docker', 'Gjnup-PuquQ', 127)],
    'ema-ui-ux-web-applications': [('Alignment and distribution', 'qQyaPqem0TA', 140), ('Gradients and colour styles', 'gUb303HQSGk', 151), ('Responsive constraints and layout grids', 'BsR9dKfkNuA', 135)],
    'ema-machine-learning-python': [('Python primer', 'x7X9w_GIm1s', 143), ('Machine-learning concepts', 'PeMlggyqz0Y', 154), ('Building a model with TensorFlow', 'i8NETqtGHms', 159)],
})

# Assessments for Rafin/Ema courses: 2 coding problems, a 3-question unit
# quiz and a 5-question final exam per course. Question tuples are
# (question, option_a, option_b, option_c, option_d, correct_answer).
COURSE_ASSESSMENTS = {
    'rafin-full-stack-nextjs-django': {
        'coding': [
            ('Course API response', 'Read a course title and learner count, then print "<title>: <count> learners".', 'Two lines: title, then integer count.', 'Formatted summary line.', [{'input': 'Django Basics\n25\n', 'output': 'Django Basics: 25 learners\n'}]),
            ('Enrolment total', 'Read space-separated enrolment counts and print their total.', 'One line of integers.', 'One integer.', [{'input': '10 20 30\n', 'output': '60\n'}]),
        ],
        'quiz': [
            ('In a Next.js + Django app, the Django REST API mainly provides…', 'Only CSS', 'Data and business logic over HTTP', 'Browser rendering only', 'Image editing', 'b'),
            ('Which HTTP method is normally used to create a resource?', 'GET', 'POST', 'HEAD', 'OPTIONS only', 'b'),
            ('Why keep secrets on the backend?', 'Browsers cannot read them there', 'It makes CSS faster', 'It removes databases', 'It avoids HTTPS', 'a'),
        ],
        'final': [
            ('A 201 response normally means…', 'Not found', 'Created', 'Server error', 'Redirect only', 'b'),
            ('CSRF protection is most relevant when using…', 'Session cookies', 'Static images', 'CSS variables', 'Local fonts', 'a'),
            ('A reverse proxy can…', 'Route requests to app servers', 'Replace all tests', 'Write course content', 'Remove authentication', 'a'),
            ('Pagination helps APIs by…', 'Returning bounded result sets', 'Deleting records', 'Hiding errors', 'Increasing image size', 'a'),
            ('Before deployment you should…', 'Skip migrations', 'Run tests and collect static files', 'Expose secrets', 'Disable HTTPS', 'b'),
        ],
    },
    'rafin-data-structures-algorithms-python': {
        'coding': [
            ('Second largest', 'Read integers and print the second largest distinct value.', 'One line of integers.', 'One integer.', [{'input': '5 1 9 9 3\n', 'output': '5\n'}]),
            ('Balanced brackets', 'Print YES if brackets ()[]{} are balanced, otherwise NO.', 'One string.', 'YES or NO.', [{'input': '{[()]}\n', 'output': 'YES\n'}, {'input': '{[(])}\n', 'output': 'NO\n'}]),
        ],
        'quiz': [
            ('Average lookup in a hash table is…', 'O(1)', 'O(n)', 'O(n log n)', 'O(n²)', 'a'),
            ('Binary search requires the data to be…', 'Random', 'Sorted', 'Duplicated', 'Encrypted', 'b'),
            ('A stack follows…', 'FIFO', 'LIFO', 'Priority only', 'Random access', 'b'),
        ],
        'final': [
            ('Merge sort time complexity is…', 'O(n)', 'O(n log n)', 'O(n²) always', 'O(1)', 'b'),
            ('BFS commonly uses a…', 'Stack', 'Queue', 'Heap only', 'Set only', 'b'),
            ('Recursion needs a…', 'Base case', 'Global variable', 'Loop forever', 'Database', 'a'),
            ('A binary search tree inorder traversal gives…', 'Random order', 'Sorted order', 'Reverse only', 'Level order', 'b'),
            ('Dynamic programming helps when subproblems…', 'Overlap', 'Never repeat', 'Are unrelated', 'Use no memory', 'a'),
        ],
    },
    'rafin-software-engineering-capstone-lab': {
        'coding': [
            ('Sprint points', 'Read completed story points and print total and average rounded to 1 decimal.', 'One line of integers.', 'Total and average.', [{'input': '5 8 3\n', 'output': '16 5.3\n'}]),
            ('Requirement IDs', 'Read requirement codes and print them sorted, comma-separated.', 'One line of codes.', 'Sorted codes.', [{'input': 'FR-03 FR-01 FR-02\n', 'output': 'FR-01,FR-02,FR-03\n'}]),
        ],
        'quiz': [
            ('A good requirement should be…', 'Ambiguous', 'Testable', 'Secret', 'Unbounded', 'b'),
            ('Git branches help teams by…', 'Isolating work', 'Deleting history', 'Avoiding reviews', 'Replacing tests', 'a'),
            ('A capstone demo should show…', 'Only slides', 'Working core features', 'Unfinished code only', 'No data', 'b'),
        ],
        'final': [
            ('Acceptance criteria define…', 'When a feature is done', 'Team salaries', 'Server location', 'Logo colour', 'a'),
            ('Regression testing checks…', 'Old features still work', 'Only new UI', 'Marketing reach', 'Database size', 'a'),
            ('A risk register records…', 'Risks and mitigations', 'Only successes', 'Passwords', 'User emails', 'a'),
            ('Version control history helps…', 'Trace changes', 'Hide defects', 'Avoid documentation', 'Skip backups', 'a'),
            ('Deployment readiness includes…', 'Backups and rollback plan', 'No monitoring', 'Shared secrets', 'Untested migrations', 'a'),
        ],
    },
    'rafin-machine-learning-software-engineers': {
        'coding': [
            ('Accuracy calculator', 'Read correct and total predictions; print accuracy percent to 1 decimal.', 'Two integers.', 'Percent value.', [{'input': '18 20\n', 'output': '90.0\n'}]),
            ('Feature mean', 'Read numbers and print their mean to 2 decimals.', 'One line of numbers.', 'Mean.', [{'input': '1 2 3 4\n', 'output': '2.50\n'}]),
        ],
        'quiz': [
            ('Training/test split prevents…', 'Overfitting claims on seen data', 'All errors', 'Data cleaning', 'Deployment', 'a'),
            ('Precision focuses on…', 'Predicted positives that are correct', 'All negatives', 'Training time', 'Feature count', 'a'),
            ('Data leakage means…', 'Using unavailable future information', 'Saving a model', 'Normalising data', 'Using validation', 'a'),
        ],
        'final': [
            ('Recall is important when…', 'Missing positives is costly', 'False alarms are free', 'Data is tiny', 'No labels exist', 'a'),
            ('Cross-validation estimates…', 'Generalisation performance', 'Exact production accuracy', 'User satisfaction', 'Server cost', 'a'),
            ('Class imbalance can make accuracy…', 'Misleading', 'Always perfect', 'Irrelevant to labels', 'Equal to recall', 'a'),
            ('Model monitoring detects…', 'Data or performance drift', 'Only UI bugs', 'Password leaks', 'CSS errors', 'a'),
            ('A baseline model helps…', 'Judge whether complexity is worthwhile', 'Avoid evaluation', 'Replace data', 'Hide bias', 'a'),
        ],
    },
    'rafin-system-design-deployment': {
        'coding': [
            ('Request capacity', 'Read requests per server and server count; print total capacity.', 'Two integers.', 'One integer.', [{'input': '250 4\n', 'output': '1000\n'}]),
            ('Uptime percent', 'Read uptime and total minutes; print uptime percent to 2 decimals.', 'Two numbers.', 'Percent.', [{'input': '99 100\n', 'output': '99.00\n'}]),
        ],
        'quiz': [
            ('Load balancing mainly…', 'Distributes traffic', 'Encrypts passwords', 'Writes code', 'Stores images', 'a'),
            ('Caching helps by…', 'Serving repeated data faster', 'Deleting databases', 'Avoiding HTTPS', 'Removing tests', 'a'),
            ('A queue is useful for…', 'Asynchronous work', 'CSS layout', 'Static hosting only', 'Password storage', 'a'),
        ],
        'final': [
            ('Horizontal scaling means…', 'Adding more instances', 'Bigger single machine only', 'More CSS', 'Fewer users', 'a'),
            ('A health check helps a proxy…', 'Avoid unhealthy instances', 'Design logos', 'Train models', 'Write SQL', 'a'),
            ('Database indexes speed…', 'Lookups, with write/storage cost', 'All operations free', 'Only backups', 'Network cables', 'a'),
            ('Idempotent APIs make retries…', 'Safer', 'Impossible', 'Slower always', 'Unauthenticated', 'a'),
            ('Observability includes…', 'Logs, metrics and traces', 'Only screenshots', 'No alerts', 'Manual guessing', 'a'),
        ],
    },
    'rafin-django-rest-api-practice': {
        'coding': [
            ('Status label', 'Read an HTTP status code and print SUCCESS for 2xx, CLIENT for 4xx, SERVER for 5xx, otherwise OTHER.', 'One integer.', 'One label.', [{'input': '201\n', 'output': 'SUCCESS\n'}, {'input': '404\n', 'output': 'CLIENT\n'}]),
            ('Query filter count', 'Read comma-separated categories and a target; print how many match.', 'Two lines: categories, target.', 'One integer.', [{'input': 'web,data,web\nweb\n', 'output': '2\n'}]),
        ],
        'quiz': [
            ('A serializer mainly…', 'Converts and validates data', 'Hosts the site', 'Compiles CSS', 'Backs up MySQL', 'a'),
            ('Permission classes control…', 'Who may access an endpoint', 'Image size', 'Database indexes', 'Frontend routes only', 'a'),
            ('Filtering should usually happen…', 'In the queryset', 'In CSS', 'In the browser title', 'After deleting data', 'a'),
        ],
        'final': [
            ('A viewset combines…', 'Related API actions', 'Only templates', 'Database migrations', 'Static files', 'a'),
            ('Validation errors should return…', '400 with details', '200 always', '500 always', 'No body ever', 'a'),
            ('Throttling protects against…', 'Abusive request rates', 'Slow CSS', 'Large fonts', 'Missing images', 'a'),
            ('API versioning helps…', 'Evolve clients safely', 'Avoid tests', 'Hide secrets', 'Remove auth', 'a'),
            ('N+1 queries are reduced by…', 'select_related/prefetch_related', 'More loops', 'No indexes', 'Larger payloads', 'a'),
        ],
    },
}

COURSE_ASSESSMENTS.update({
    'ema-frontend-react-typescript': {
        'coding': [
            ('Component label', 'Read a component name and count; print "<name> x<count>".', 'Two lines.', 'Formatted label.', [{'input': 'CourseCard\n6\n', 'output': 'CourseCard x6\n'}]),
            ('Visible items', 'Read comma-separated items and print only items longer than 3 characters, comma-separated.', 'One line.', 'Filtered items.', [{'input': 'a,card,ui,button\n', 'output': 'card,button\n'}]),
        ],
        'quiz': [
            ('React props are…', 'Inputs to a component', 'Database tables', 'CSS files', 'Server logs', 'a'),
            ('TypeScript helps by…', 'Catching type errors earlier', 'Removing browsers', 'Hosting APIs', 'Compressing images', 'a'),
            ('State updates should be…', 'Immutable in approach', 'Direct mutations always', 'Stored in CSS', 'Hidden from React', 'a'),
        ],
        'final': [
            ('Keys in lists should be…', 'Stable and unique', 'Random each render', 'Always index for reorderable lists', 'Empty', 'a'),
            ('Accessible buttons need…', 'Clear labels and focus states', 'Only colour', 'Tiny text', 'No keyboard support', 'a'),
            ('useEffect is for…', 'Synchronising with external systems', 'All calculations', 'Styling only', 'Database schema', 'a'),
            ('Controlled inputs keep value in…', 'React state', 'CSS', 'Local storage only', 'The URL always', 'a'),
            ('Component composition improves…', 'Reuse and clarity', 'Bundle secrecy', 'Server uptime', 'SQL speed', 'a'),
        ],
    },
    'ema-python-problem-solving': {
        'coding': [
            ('Sum of evens', 'Read integers and print the sum of even numbers.', 'One line of integers.', 'One integer.', [{'input': '1 2 3 4 6\n', 'output': '12\n'}]),
            ('Word frequency', 'Read a sentence and print the most frequent word; ties choose first encountered.', 'One sentence.', 'One word.', [{'input': 'python is fun and python is clear\n', 'output': 'python\n'}]),
        ],
        'quiz': [
            ('Which type is mutable?', 'tuple', 'list', 'str', 'int', 'b'),
            ('len("Venus") returns…', '4', '5', '6', 'Error', 'b'),
            ('A function returns a value with…', 'yield only', 'return', 'print only', 'break', 'b'),
        ],
        'final': [
            ('Dictionary lookup is typically…', 'O(1) average', 'O(n²)', 'O(n log n)', 'O(n!)', 'a'),
            ('List comprehension is used to…', 'Build lists concisely', 'Connect databases', 'Style pages', 'Compile C', 'a'),
            ('Exceptions should be…', 'Handled specifically', 'Ignored always', 'Used for all loops', 'Hidden from users always', 'a'),
            ('String slicing s[1:4] returns…', 'Characters at indexes 1,2,3', 'Indexes 1 to 4 inclusive', 'First character', 'Reversed string', 'a'),
            ('Unit tests help…', 'Verify small behaviours', 'Replace design', 'Avoid coding', 'Host websites', 'a'),
        ],
    },
    'ema-database-design-sql': {
        'coding': [
            ('Table row count', 'Read table row counts and print the largest count.', 'One line of integers.', 'One integer.', [{'input': '120 45 300 90\n', 'output': '300\n'}]),
            ('Unique categories', 'Read comma-separated categories and print the number of distinct values.', 'One line.', 'One integer.', [{'input': 'web,data,web,design\n', 'output': '3\n'}]),
        ],
        'quiz': [
            ('A primary key…', 'Uniquely identifies a row', 'Stores passwords', 'Sorts CSS', 'Replaces indexes', 'a'),
            ('Normalisation reduces…', 'Redundancy and update anomalies', 'All queries', 'Table names', 'Backups', 'a'),
            ('JOIN combines rows based on…', 'Related columns', 'Random order', 'File size', 'User roles only', 'a'),
        ],
        'final': [
            ('A foreign key enforces…', 'Referential integrity', 'Faster CSS', 'Unique usernames only', 'Encryption', 'a'),
            ('GROUP BY is used with…', 'Aggregate functions', 'Only DELETE', 'HTML forms', 'Transactions only', 'a'),
            ('An index can speed…', 'Selective lookups', 'Every write free', 'Backups only', 'Network latency', 'a'),
            ('Transactions provide…', 'Atomicity', 'Styling', 'Image compression', 'User sessions', 'a'),
            ('A many-to-many relation usually needs…', 'A junction table', 'One text column', 'No keys', 'Duplicate rows', 'a'),
        ],
    },
    'ema-software-testing-qa': {
        'coding': [
            ('Pass rate', 'Read passed and total tests; print pass rate percent to 1 decimal.', 'Two integers.', 'Percent.', [{'input': '45 50\n', 'output': '90.0\n'}]),
            ('Failed test names', 'Read comma-separated results like name:pass and print failed names comma-separated.', 'One line.', 'Failed names or NONE.', [{'input': 'login:pass,search:fail,pay:fail\n', 'output': 'search,pay\n'}]),
        ],
        'quiz': [
            ('A unit test checks…', 'A small isolated behaviour', 'Whole production only', 'Marketing copy', 'Server hardware', 'a'),
            ('Boundary testing focuses on…', 'Edge values', 'Only happy paths', 'Colours', 'File names', 'a'),
            ('A bug report should include…', 'Steps to reproduce', 'Only opinion', 'Passwords', 'No environment', 'a'),
        ],
        'final': [
            ('Regression tests protect against…', 'Reintroducing old defects', 'New requirements only', 'Slow networks', 'Design changes', 'a'),
            ('Test doubles replace…', 'Dependencies in tests', 'All assertions', 'Production data', 'User feedback', 'a'),
            ('Coverage alone does not prove…', 'Correct assertions', 'Code was executed', 'Tests ran', 'Files exist', 'a'),
            ('Acceptance testing validates…', 'User/business requirements', 'Only functions', 'CSS pixels', 'Database size', 'a'),
            ('Flaky tests should be…', 'Investigated and stabilised', 'Ignored forever', 'Run only once', 'Hidden', 'a'),
        ],
    },
    'ema-ui-ux-web-applications': {
        'coding': [
            ('Contrast label', 'Read a contrast ratio and print PASS if at least 4.5, otherwise FAIL.', 'One number.', 'PASS or FAIL.', [{'input': '7.0\n', 'output': 'PASS\n'}, {'input': '3.2\n', 'output': 'FAIL\n'}]),
            ('Grid columns', 'Read screen width; print 1 under 640, 2 under 1024, otherwise 3.', 'One integer.', 'One integer.', [{'input': '1280\n', 'output': '3\n'}]),
        ],
        'quiz': [
            ('A wireframe mainly shows…', 'Layout and structure', 'Final photography', 'Database schema', 'Server logs', 'a'),
            ('Good hierarchy helps users…', 'Scan important content first', 'Read every word', 'Ignore headings', 'Use more clicks', 'a'),
            ('Accessibility includes…', 'Keyboard and contrast support', 'Only colour choices', 'Small text', 'Hover-only actions', 'a'),
        ],
        'final': [
            ('A design system provides…', 'Reusable components and rules', 'Only logos', 'Random styles', 'Backend APIs', 'a'),
            ('Usability testing observes…', 'Real users completing tasks', 'Only designer opinion', 'Server uptime', 'Code coverage', 'a'),
            ('Whitespace improves…', 'Readability and grouping', 'Loading secrecy', 'Database speed', 'Password strength', 'a'),
            ('Responsive design adapts to…', 'Different screen sizes', 'Only desktop', 'Print only', 'User passwords', 'a'),
            ('Error messages should…', 'Explain how to recover', 'Blame users', 'Hide the problem', 'Use codes only', 'a'),
        ],
    },
    'ema-machine-learning-python': {
        'coding': [
            ('Mean and range', 'Read numbers; print mean to 2 decimals and range.', 'One line of numbers.', 'Mean and range.', [{'input': '2 4 9\n', 'output': '5.00 7\n'}]),
            ('Prediction matches', 'Read two comma-separated label lists and print matching count.', 'Two lines.', 'One integer.', [{'input': 'cat,dog,cat\ncat,cat,cat\n', 'output': '2\n'}]),
        ],
        'quiz': [
            ('Supervised learning uses…', 'Labelled examples', 'No data', 'Only images', 'Random labels', 'a'),
            ('Overfitting means…', 'Memorising training data', 'Perfect generalisation', 'No training', 'Small model always', 'a'),
            ('Features are…', 'Input variables', 'Final answers only', 'CSS classes', 'User passwords', 'a'),
        ],
        'final': [
            ('A validation set helps…', 'Tune and compare models', 'Replace test data claims', 'Store secrets', 'Clean HTML', 'a'),
            ('Confusion matrix shows…', 'Prediction errors by class', 'Training speed', 'Feature names only', 'Server load', 'a'),
            ('Scaling features can help…', 'Distance-based models', 'All models equally always', 'Data privacy', 'Label quality', 'a'),
            ('Bias in data can cause…', 'Unfair predictions', 'Faster training always', 'Perfect accuracy', 'No evaluation need', 'a'),
            ('A test set should be…', 'Kept unseen until final evaluation', 'Used for training', 'Edited to improve score', 'Ignored', 'a'),
        ],
    },
})

# Extra completed mentor sessions for supplied team mentors. The generic
# one-session-per-mentor seed still runs; these add 14 more per person.
# Standalone beginner problems for the learner Coding Problems catalog.
# Problem has no separate example/constraint/starter-code fields, so the seed
# command includes those sections in the statement shown by the existing UI.
BASIC_CODING_PROBLEMS = [
    {
        'title': 'Sum Two Numbers',
        'statement': 'Read two integers and print their sum.',
        'input_format': 'One line containing two space-separated integers, a and b.',
        'output_format': 'Print a + b as one integer.',
        'example_input': '2 3\n',
        'example_output': '5\n',
        'constraints': '-10^9 <= a, b <= 10^9.',
        'starter_code': 'a, b = map(int, input().split())\n# TODO: print the sum\n',
        'test_cases': [
            {'input': '2 3\n', 'output': '5\n'},
            {'input': '-4 10\n', 'output': '6\n'},
            {'input': '0 0\n', 'output': '0\n'},
        ],
    },
    {
        'title': 'Even or Odd',
        'statement': 'Read an integer and print Even if it is even, otherwise print Odd.',
        'input_format': 'One integer, n.',
        'output_format': 'Print Even or Odd.',
        'example_input': '4\n',
        'example_output': 'Even\n',
        'constraints': '-10^9 <= n <= 10^9.',
        'starter_code': 'n = int(input())\n# TODO: print Even or Odd\n',
        'test_cases': [
            {'input': '4\n', 'output': 'Even\n'},
            {'input': '7\n', 'output': 'Odd\n'},
            {'input': '0\n', 'output': 'Even\n'},
        ],
    },
    {
        'title': 'Largest of Three Numbers',
        'statement': 'Read three integers and print the largest value.',
        'input_format': 'One line containing three space-separated integers.',
        'output_format': 'Print the largest integer.',
        'example_input': '5 12 7\n',
        'example_output': '12\n',
        'constraints': '-10^9 <= each integer <= 10^9.',
        'starter_code': 'a, b, c = map(int, input().split())\n# TODO: print the largest value\n',
        'test_cases': [
            {'input': '5 12 7\n', 'output': '12\n'},
            {'input': '-3 -1 -9\n', 'output': '-1\n'},
            {'input': '8 8 2\n', 'output': '8\n'},
        ],
    },
    {
        'title': 'Factorial',
        'statement': 'Read a non-negative integer n and print n! (n factorial).',
        'input_format': 'One integer, n.',
        'output_format': 'Print n! as one integer.',
        'example_input': '5\n',
        'example_output': '120\n',
        'constraints': '0 <= n <= 20.',
        'starter_code': 'n = int(input())\nresult = 1\n# TODO: multiply result by the numbers from 2 to n, then print it\n',
        'test_cases': [
            {'input': '0\n', 'output': '1\n'},
            {'input': '5\n', 'output': '120\n'},
            {'input': '7\n', 'output': '5040\n'},
        ],
    },
    {
        'title': 'Fibonacci Number',
        'statement': 'Print the nth Fibonacci number, where F(0) = 0 and F(1) = 1.',
        'input_format': 'One integer, n.',
        'output_format': 'Print F(n) as one integer.',
        'example_input': '6\n',
        'example_output': '8\n',
        'constraints': '0 <= n <= 50.',
        'starter_code': 'n = int(input())\na, b = 0, 1\n# TODO: advance the sequence n times, then print a\n',
        'test_cases': [
            {'input': '0\n', 'output': '0\n'},
            {'input': '1\n', 'output': '1\n'},
            {'input': '6\n', 'output': '8\n'},
            {'input': '10\n', 'output': '55\n'},
        ],
    },
    {
        'title': 'Reverse a String',
        'statement': 'Read one line of text and print it in reverse order.',
        'input_format': 'One line of text, which may contain spaces.',
        'output_format': 'Print the reversed text.',
        'example_input': 'hello\n',
        'example_output': 'olleh\n',
        'constraints': 'The text length is between 1 and 1000 characters.',
        'starter_code': 'text = input()\n# TODO: print the reversed text\n',
        'test_cases': [
            {'input': 'hello\n', 'output': 'olleh\n'},
            {'input': 'Venus Learning\n', 'output': 'gninraeL suneV\n'},
            {'input': 'a\n', 'output': 'a\n'},
        ],
    },
    {
        'title': 'Palindrome Check',
        'statement': 'Read one word and print YES if it is a palindrome ignoring letter case, otherwise print NO.',
        'input_format': 'One word containing letters only.',
        'output_format': 'Print YES or NO.',
        'example_input': 'Madam\n',
        'example_output': 'YES\n',
        'constraints': 'The word length is between 1 and 1000 characters.',
        'starter_code': 'word = input().strip().lower()\n# TODO: compare the word with its reverse and print YES or NO\n',
        'test_cases': [
            {'input': 'Madam\n', 'output': 'YES\n'},
            {'input': 'hello\n', 'output': 'NO\n'},
            {'input': 'racecar\n', 'output': 'YES\n'},
        ],
    },
    {
        'title': 'Count Vowels',
        'statement': 'Read one line of text and print how many vowels (a, e, i, o, u) it contains. Count uppercase and lowercase vowels.',
        'input_format': 'One line of text, which may contain spaces.',
        'output_format': 'Print the vowel count as one integer.',
        'example_input': 'Hello\n',
        'example_output': '2\n',
        'constraints': 'The text length is between 1 and 1000 characters.',
        'starter_code': 'text = input()\ncount = 0\n# TODO: count the vowels in text, then print count\n',
        'test_cases': [
            {'input': 'Hello\n', 'output': '2\n'},
            {'input': 'Venus Learning\n', 'output': '5\n'},
            {'input': 'xyz\n', 'output': '0\n'},
        ],
    },
    {
        'title': 'Sum of an Array',
        'statement': 'Read n integers and print their sum.',
        'input_format': 'The first line contains n. The second line contains n space-separated integers.',
        'output_format': 'Print the sum as one integer.',
        'example_input': '5\n1 2 3 4 5\n',
        'example_output': '15\n',
        'constraints': '1 <= n <= 1000; -10^6 <= each integer <= 10^6.',
        'starter_code': 'n = int(input())\nnumbers = list(map(int, input().split()))\n# TODO: print the sum of numbers\n',
        'test_cases': [
            {'input': '5\n1 2 3 4 5\n', 'output': '15\n'},
            {'input': '3\n-2 0 7\n', 'output': '5\n'},
            {'input': '1\n42\n', 'output': '42\n'},
        ],
    },
    {
        'title': 'Find the Maximum',
        'statement': 'Read n integers and print the maximum value.',
        'input_format': 'The first line contains n. The second line contains n space-separated integers.',
        'output_format': 'Print the maximum integer.',
        'example_input': '5\n3 9 2 9 4\n',
        'example_output': '9\n',
        'constraints': '1 <= n <= 1000; -10^9 <= each integer <= 10^9.',
        'starter_code': 'n = int(input())\nnumbers = list(map(int, input().split()))\n# TODO: print the maximum value\n',
        'test_cases': [
            {'input': '5\n3 9 2 9 4\n', 'output': '9\n'},
            {'input': '4\n-8 -3 -10 -1\n', 'output': '-1\n'},
            {'input': '1\n42\n', 'output': '42\n'},
        ],
    },
    {
        'title': 'Prime Number Check',
        'statement': 'Read an integer and print YES if it is prime, otherwise print NO.',
        'input_format': 'One integer, n.',
        'output_format': 'Print YES or NO.',
        'example_input': '13\n',
        'example_output': 'YES\n',
        'constraints': '0 <= n <= 10^6.',
        'starter_code': 'n = int(input())\n# TODO: check divisors and print YES or NO\n',
        'test_cases': [
            {'input': '2\n', 'output': 'YES\n'},
            {'input': '9\n', 'output': 'NO\n'},
            {'input': '13\n', 'output': 'YES\n'},
            {'input': '1\n', 'output': 'NO\n'},
        ],
    },
    {
        'title': 'Multiplication Table',
        'statement': 'Read an integer n and print its multiplication table from 1 to 10.',
        'input_format': 'One integer, n.',
        'output_format': 'Print 10 lines in the format: n x i = product.',
        'example_input': '3\n',
        'example_output': '3 x 1 = 3\n3 x 2 = 6\n3 x 3 = 9\n3 x 4 = 12\n3 x 5 = 15\n3 x 6 = 18\n3 x 7 = 21\n3 x 8 = 24\n3 x 9 = 27\n3 x 10 = 30\n',
        'constraints': '1 <= n <= 1000.',
        'starter_code': 'n = int(input())\nfor i in range(1, 11):\n    # TODO: print one multiplication-table line\n    pass\n',
        'test_cases': [
            {
                'input': '3\n',
                'output': '3 x 1 = 3\n3 x 2 = 6\n3 x 3 = 9\n3 x 4 = 12\n3 x 5 = 15\n3 x 6 = 18\n3 x 7 = 21\n3 x 8 = 24\n3 x 9 = 27\n3 x 10 = 30\n',
            },
            {
                'input': '5\n',
                'output': '5 x 1 = 5\n5 x 2 = 10\n5 x 3 = 15\n5 x 4 = 20\n5 x 5 = 25\n5 x 6 = 30\n5 x 7 = 35\n5 x 8 = 40\n5 x 9 = 45\n5 x 10 = 50\n',
            },
        ],
    },
]

EXTRA_MENTOR_SESSIONS = {
    'ihrafin01@gmail.com': [
        ('Full-stack project architecture review', 2, 5, 'Excellent architecture guidance; my project structure is much clearer now.'),
        ('Next.js and Django integration help', 1, 5, 'Solved my API integration problem step by step.'),
        ('Data structures interview practice', 2, 5, 'Clear explanations and very useful practice questions.'),
        ('Capstone planning and scope review', 1, 5, 'Helped me turn a broad idea into a realistic plan.'),
        ('Django REST authentication debugging', 1, 4, 'Patient debugging and practical security advice.'),
        ('System design fundamentals session', 2, 5, 'Made scaling and deployment trade-offs easy to understand.'),
        ('Machine-learning project guidance', 1, 5, 'Great advice on evaluation and presenting results honestly.'),
        ('Git workflow and code review practice', 1, 5, 'Very clear Git workflow and review feedback.'),
        ('Docker deployment troubleshooting', 2, 5, 'Fixed my deployment issues and explained every step.'),
        ('Algorithms complexity clinic', 1, 4, 'Helpful examples for Big-O and recursion.'),
        ('Portfolio project feedback', 1, 5, 'Specific, honest feedback that improved my portfolio.'),
        ('API design and pagination review', 2, 5, 'Professional API advice with practical examples.'),
        ('Final-year project presentation preparation', 1, 5, 'Helped me present my capstone with confidence.'),
        ('Full-stack debugging session', 1, 5, 'Found the bug quickly and taught me how to trace it.'),
    ],
    'ema189@gmail.com': [
        ('React component design review', 2, 5, 'Beautiful, practical feedback on my React components.'),
        ('TypeScript fundamentals session', 1, 5, 'Made TypeScript types much less confusing.'),
        ('Python problem-solving practice', 2, 5, 'Patient guidance and clear problem-solving steps.'),
        ('Database schema design help', 1, 5, 'My tables and relationships are properly structured now.'),
        ('SQL query practice session', 1, 4, 'Useful joins and grouping examples.'),
        ('Software testing strategy review', 2, 5, 'Excellent test planning and bug-report advice.'),
        ('UI/UX portfolio feedback', 1, 5, 'Specific design feedback that improved my screens.'),
        ('Accessible interface review', 1, 5, 'Clear accessibility checks I can apply immediately.'),
        ('Machine-learning basics guidance', 2, 5, 'Explained training and evaluation in simple steps.'),
        ('Frontend state management help', 1, 4, 'Helpful, practical state-management guidance.'),
        ('Capstone UI and testing review', 2, 5, 'Thorough review of both interface and test coverage.'),
        ('Python functions and collections clinic', 1, 5, 'Very clear examples and encouraging feedback.'),
        ('Figma prototype feedback', 1, 5, 'Improved my prototype flow and visual hierarchy.'),
        ('Final-year project quality review', 1, 5, 'Detailed QA feedback before my presentation.'),
    ],
}
