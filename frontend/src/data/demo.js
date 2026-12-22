export const DATE_RANGES = {
  '7d': { label: 'Last 7 Days', revMult: 0.28, leadMult: 0.27, convDelta: 0.4, revTrend: '+9.2%', leadTrend: '+7.5%', convTrend: '+1.1%' },
  'sep2026': { label: 'Sep 1 – Sep 30, 2026', revMult: 1.0, leadMult: 1.0, convDelta: 0, revTrend: '+18.4%', leadTrend: '+12.8%', convTrend: '+2.4%' },
  'q3': { label: 'Q3 2026', revMult: 2.85, leadMult: 2.75, convDelta: 0.6, revTrend: '+24.1%', leadTrend: '+19.3%', convTrend: '+3.1%' },
  'fy2026': { label: 'Full Year 2026', revMult: 10.6, leadMult: 10.2, convDelta: 0.9, revTrend: '+36.8%', leadTrend: '+28.4%', convTrend: '+4.2%' },
};

export const CHANNEL_COLORS = {
  'Organic Search': '#312E81',
  'Paid Search': '#4F46E5',
  'Social Media': '#818CF8',
  'Email': '#C7D2FE',
};

export function getDefaultState() {
  return {
    campaigns: [
      {
        id: 'cmp-1',
        name: 'Summer Launch',
        category: 'Product Launch Campaign',
        channel: 'Meta Ads',
        mixGroup: 'Social Media',
        budget: 12400,
        revenue: 34800,
        leads: 842,
        conversion: 9.2,
        status: 'Active',
        createdAt: '2026-09-24',
        image: './images/summer-launch.jpg',
        notes: 'Flagship Q3 product launch targeting high-intent SaaS buyers across Meta feeds and stories.'
      },
      {
        id: 'cmp-2',
        name: 'Product Hunt',
        category: 'Growth Campaign',
        channel: 'Search',
        mixGroup: 'Paid Search',
        budget: 8200,
        revenue: 24900,
        leads: 426,
        conversion: 7.8,
        status: 'Active',
        createdAt: '2026-09-21',
        image: './images/product-hunt.jpg',
        notes: 'Launch-day search capture and retargeting funnel for Product Hunt visitors.'
      },
      {
        id: 'cmp-3',
        name: 'Black Friday',
        category: 'Seasonal Campaign',
        channel: 'Email',
        mixGroup: 'Email',
        budget: 4800,
        revenue: 16200,
        leads: 318,
        conversion: 11.4,
        status: 'Scheduled',
        createdAt: '2026-09-19',
        image: './images/black-friday.jpg',
        notes: 'VIP early-access email sequence with tiered annual plan discounts.'
      },
      {
        id: 'cmp-4',
        name: 'Brand Awareness',
        category: 'Brand Campaign',
        channel: 'Social',
        mixGroup: 'Social Media',
        budget: 3400,
        revenue: 8100,
        leads: 192,
        conversion: 5.8,
        status: 'Paused',
        createdAt: '2026-09-16',
        image: './images/brand-awareness.jpg',
        notes: 'Top-of-funnel video storytelling across LinkedIn and Instagram.'
      },
      {
        id: 'cmp-5',
        name: 'Enterprise SEO Hub',
        category: 'Organic Growth',
        channel: 'Organic',
        mixGroup: 'Organic Search',
        budget: 6500,
        revenue: 19800,
        leads: 468,
        conversion: 9.6,
        status: 'Active',
        createdAt: '2026-09-14',
        image: './images/seo-hub.jpg',
        notes: 'High-converting comparison landing pages and technical SEO clusters.'
      },
      {
        id: 'cmp-6',
        name: 'AI Webinar Series',
        category: 'Lead Gen Campaign',
        channel: 'Search',
        mixGroup: 'Paid Search',
        budget: 5400,
        revenue: 11400,
        leads: 214,
        conversion: 8.4,
        status: 'Active',
        createdAt: '2026-09-12',
        image: './images/ai-webinar.jpg',
        notes: 'Live executive workshop capturing mid-market marketing directors.'
      },
      {
        id: 'cmp-7',
        name: 'Q3 Partner Co-Marketing',
        category: 'Partnership',
        channel: 'Email',
        mixGroup: 'Email',
        budget: 3200,
        revenue: 6820,
        leads: 138,
        conversion: 8.9,
        status: 'Active',
        createdAt: '2026-09-10',
        image: './images/partner-marketing.jpg',
        notes: 'Joint newsletter spotlight with ecosystem integration partners.'
      },
      {
        id: 'cmp-8',
        name: 'Retargeting Velocity',
        category: 'Conversion Campaign',
        channel: 'Meta Ads',
        mixGroup: 'Paid Search',
        budget: 4100,
        revenue: 6400,
        leads: 244,
        conversion: 7.4,
        status: 'Scheduled',
        createdAt: '2026-09-08',
        image: './images/retargeting.jpg',
        notes: 'Dynamic retargeting for pricing page visitors who did not book a demo.'
      }
    ],
    leads: [
      { id: 'ld-1', name: 'Elena Rostova', email: 'elena@example.com', company: 'Vanguard Cloud', channel: 'Organic Search', score: 94, value: 18500, stage: 'Won', avatar: './images/lead-elena.jpg', createdAt: '2026-09-25' },
      { id: 'ld-2', name: 'Marcus Vance', email: 'm.vance@example.com', company: 'StripeFlow', channel: 'Paid Search', score: 88, value: 14200, stage: 'Proposal', avatar: './images/lead-marcus.jpg', createdAt: '2026-09-24' },
      { id: 'ld-3', name: 'Sophia Chen', email: 'sophia@example.com', company: 'Lumina AI', channel: 'Social Media', score: 82, value: 11800, stage: 'Qualified', avatar: './images/lead-sophia.jpg', createdAt: '2026-09-22' },
      { id: 'ld-4', name: 'Liam O’Connor', email: 'liam@example.com', company: 'NordicPay', channel: 'Email', score: 76, value: 9400, stage: 'Contacted', avatar: './images/lead-liam.jpg', createdAt: '2026-09-20' },
      { id: 'ld-5', name: 'Amara Okafor', email: 'amara@example.com', company: 'Kinetix Dev', channel: 'Paid Search', score: 91, value: 22000, stage: 'Proposal', avatar: './images/lead-amara.jpg', createdAt: '2026-09-18' },
      { id: 'ld-6', name: 'David Kim', email: 'dkim@example.com', company: 'Solaris Tech', channel: 'Organic Search', score: 85, value: 16000, stage: 'Won', avatar: './images/lead-david.jpg', createdAt: '2026-09-15' },
    ],
    audience: [
      { id: 'aud-1', name: 'Enterprise SaaS Buyers', description: 'Decision makers at 250+ employee tech companies', size: 14280, engagement: 68.4, ltv: 4820, status: 'Active' },
      { id: 'aud-2', name: 'High-Intent Pricing Visitors', description: 'Visited pricing page 2+ times in last 14 days', size: 6420, engagement: 74.2, ltv: 3150, status: 'Active' },
      { id: 'aud-3', name: 'Product Hunt Early Adopters', description: 'Startup founders & product leads from PH launch', size: 9150, engagement: 61.8, ltv: 1890, status: 'Active' },
      { id: 'aud-4', name: 'Dormant Trial Users', description: 'Signed up 30–60 days ago without upgrading', size: 4890, engagement: 28.5, ltv: 940, status: 'Paused' },
      { id: 'aud-5', name: 'Newsletter VIP Subscribers', description: 'Top 15% email open & click-through cohort', size: 18600, engagement: 81.0, ltv: 2740, status: 'Active' },
    ],
    analyticsEvents: [
      { id: 'evt-1', name: 'Demo Request Submitted', channel: 'Paid Search', conversions: 412, revenue: 46800, cpa: 42.5, roi: 4.8, status: 'Active' },
      { id: 'evt-2', name: 'Annual Plan Checkout', channel: 'Organic Search', conversions: 328, revenue: 51200, cpa: 24.1, roi: 6.2, status: 'Active' },
      { id: 'evt-3', name: 'Free Trial Activation', channel: 'Social Media', conversions: 584, revenue: 18900, cpa: 31.8, roi: 3.1, status: 'Active' },
      { id: 'evt-4', name: 'VIP Promo Redemption', channel: 'Email', conversions: 196, revenue: 11520, cpa: 14.2, roi: 5.4, status: 'Scheduled' },
    ],
    notifications: [
      { id: 'n-1', title: 'Paid Search outperform +24%', desc: 'Conversion rate naik 18% minggu ini dengan CPA stabil.', time: '12m lalu', read: false },
      { id: 'n-2', title: 'Summer Launch capai 842 leads', desc: 'Target bulanan tercapai 6 hari lebih cepat.', time: '2j lalu', read: false },
      { id: 'n-3', title: 'Black Friday dijadwalkan', desc: 'Email sequence siap dikirim pada 24 Nov 2026.', time: '5j lalu', read: false },
      { id: 'n-4', title: 'Laporan Mingguan Tersedia', desc: 'Ringkasan performa Week 4 sudah dapat ditinjau.', time: '1h lalu', read: true },
    ],
    quickTools: {
      content: [
        { id: 'cnt-1', title: 'Q4 Growth Playbook eBook', type: 'Whitepaper', status: 'Published', views: '12.4K' },
        { id: 'cnt-2', title: 'HEROES vs Legacy Analytics', type: 'Landing Page', status: 'Published', views: '8.9K' },
        { id: 'cnt-3', title: 'Black Friday VIP Teaser', type: 'Email Copy', status: 'Draft', views: '—' },
      ],
      automations: [
        { id: 'aut-1', name: 'Lead Scoring & Slack Alert', trigger: 'Score > 85', active: true, runs: 1240 },
        { id: 'aut-2', name: 'Trial Day-3 Onboarding Drip', trigger: 'New Signup', active: true, runs: 3810 },
        { id: 'aut-3', name: 'Paused Campaign Budget Guard', trigger: 'CPA > $65', active: false, runs: 142 },
      ],
      promotions: [
        { id: 'prm-1', code: 'HEROES25', discount: '25% OFF', usage: '184 / 500', status: 'Active' },
        { id: 'prm-2', code: 'BFVIP40', discount: '40% OFF', usage: '0 / 1000', status: 'Scheduled' },
        { id: 'prm-3', code: 'PHLAUNCH', discount: '2 Months Free', usage: '412 / 412', status: 'Paused' },
      ],
    }
  };
}
