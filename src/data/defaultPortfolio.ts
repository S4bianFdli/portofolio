import { PortfolioData } from './portfolio';

export const emptyPortfolioData: PortfolioData = {
  profile: {
    name: 'Sabian Fadli Kusuma',
    greeting: "Hi, I'm",
    titles: [
      'Frontend Developer',
      'Fullstack Developer',
      'Bot Specialist',
      'Creative Coder'
    ],
    bio: 'Hey,saya suka membuat projek keren dengan bantuan AI untuk memudahkan pekerjaan. Bagi saya, setiap baris kode adalah cara untuk menghadirkan sesuatu yang bermanfaat dan keren di dunia digital.',
    avatarUrl: '/profile.jpeg',
    cvUrl: '#',
    badges: [
      { id: 'b1', icon: 'clock', text: '1+ Years of Experience' },
      { id: 'b2', icon: 'code', text: 'Javascript Main Language' },
      { id: 'b3', icon: 'terminal', text: 'Fullstack developer' }
    ],
    socialLinks: {
      instagram: 'https://instagram.com/sabianfadlikusuma',
      github: 'https://github.com/S4bian',
      linkedin: '',
      twitter: '',
      email: 'sabianfadli08@gmail.com'
    }
  },
  about: {
    whoAmI: 'Saya seorang web developer yang berfokus pada menciptakan tampilan dan pengalaman pengguna yang sederhana, cepat, dan fungsional.',
    myApproach: 'Saya mengutamakan clean code, desain responsif, dan pengalaman pengguna yang intuitif dalam setiap proyek yang saya kerjakan.',
    personalDetails: {
      name: 'Sabian Fadli Kusuma',
      placeOfBirth: 'Surakarta, Indonesia',
      phone: '+62 896-1637-4060',
      gpa: '-',
      email: 'sabianfadli08@gmail.com',
      education: 'SMK Negeri 2 Surakarta'
    }
  },
  experiences: [
    {
      id: 'exp-01',
      year: '2026',
      role: 'Fullstack Web Developer',
      company: 'Clyn AI Agency',
      description: 'Building an AI agency system that connects to various AI models—including those from NVIDIA, OpenRouter, and Ollama—featuring integrated payment gateways, customer service, content creation, and automated social media posting. Subscriptions start at IDR 49,000. The platform is built using React technology to ensure a professional look and feel.',
      skills: ['NEXT.JS', 'NODE.JS', 'REACT', 'EXPRESS.JS', 'TAILWIND CSS', 'MYSQL', 'API INTEGRATION']
    },
    {
      id: 'exp-2',
      year: '2025',
      role: 'Bot Developer',
      company: 'Bot Multi Device',
      description: 'Membuat bot multi device dengan memanfaatkan rest api untuk menghasilkan output yang diminta oleh users,ada fitur downloader,create stiker,status server,rpg,game,dll.',
      skills: ['NODEJS']
    },
  ],
  techStack: [
    {
      id: 'cat-frontend',
      category: 'Frontend Languages & Frameworks',
      description: 'The tools I use to build beautiful, responsive, and interactive user interfaces.',
      items: [
        { name: 'React', iconName: 'Atom' },
        { name: 'Next.js', iconName: 'Layers' },
        { name: 'Tailwind CSS', iconName: 'Palette' },
        { name: 'TypeScript', iconName: 'Code' }
      ]
    },
    {
      id: 'cat-backend',
      category: 'Backend Core',
      description: 'The foundations of the APIs and services I build for web apps and bots.',
      items: [
        { name: 'Node.js', iconName: 'Server' },
        { name: 'Express.js', iconName: 'Cpu' },
        { name: 'MySQL', iconName: 'Database' },
        { name: 'MongoDB', iconName: 'HardDrive' }
      ]
    }
  ],
  projects: [
    {
      id: 'proj-1',
      title: 'Clyn AI Agency',
      category: 'Web App',
      shortDescription: 'Platform web jasa dibidang ai agent',
      fullDescription: 'Clyn AI Agency adalah solusi SaaS platform ai agent yg memudahkan umkm untuk modernisasi,menggunakan payment gateway yg bisa memudahkan dalam pembayaran.',
      image: 'https://files.catbox.moe/1rhhx5.png',
      tags: ['Next.js', 'Prisma', 'Tailwind CSS', 'Payment Gateway'],
      demoUrl: 'https://clynaiagency.netlify.app',
      githubUrl: 'https://github.com/S4bian',
      features: [
        'Dedicated admin dashboard dengan monitoring sistem realtime',
        'User billing portal & invoicing otomatis',
        'Integrasi QRIS dan Payment Gateway Indonesia',
        'Automated server deployment via API'
      ]
    },
    {
      id: 'proj-3',
      title: 'Elaina Bot (WhatsApp)',
      category: 'Bot Platform',
      shortDescription: 'Multifunctional WhatsApp bot with games, tools, and automation features designed to enhance user interaction directly within WhatsApp.',
      fullDescription: 'Elaina Bot WhatsApp adalah bot multi-perangkat cerdas yang dibangun menggunakan Baileys library. Menangani ribuan interaksi chat per hari, menyediakan mini games grup, downloader media otomatis, reminder, dan integrasi kecerdasan buatan.',
      image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=900&q=80',
      tags: ['Node.js', 'Baileys', 'Puppeteer', 'Canvas'],
      demoUrl: '',
      githubUrl: '',
      features: [
        'Multi-device session handling dengan Baileys',
        'Game kuis, RPG sederhana, dan tebak gambar',
        'Media converter (Sticker maker, video to audio)',
        'Auto moderation group & anti-link protection'
      ]
    }
  ],
  certificates: [],
  seo: {
    metaTitle: 'Sabian Fadli Kusuma (YansXiters) – Fullstack Web Developer',
    metaDescription: 'Portofolio Sabian Fadli Kusuma, Fullstack Web Developer & Bot Specialist berfokus pada React, Next.js, Node.js, Express, dan solusi web modern.',
    keywords: 'Sabian Fadli Kusuma, YansXiters, Portfolio, Fullstack Developer, Web Developer, Frontend Developer, React, Next.js, Node.js, Surakarta, Indonesia',
    ogImage: 'https://yansxiters.my.id/profile.jpeg',
    author: 'Sabian Fadli Kusuma',
    canonicalUrl: 'https://yansxiters.my.id'
  },
  adminSettings: {
    secretSlug: 'admin',
    pinCode: 'yanndgsn12',
    enablePin: false
  }
};


export const defaultPortfolioData: PortfolioData = emptyPortfolioData;
