import React, { useEffect, useState } from "react";
import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { Link } from "wouter";
import { ArrowLeft, ChevronLeft, Hexagon, Star, Play, Compass, Globe, Eye, PlayCircle, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const fadeIn = {
  hidden: { opacity: 0, y: 40 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } }
};

const stagger = {
  visible: {
    transition: {
      staggerChildren: 0.2
    }
  }
};

const navLinks = [
  { label: "الرئيسية", href: "#hero" },
  { label: "رؤيتنا", href: "#vision" },
  { label: "خدماتنا", href: "#services" },
  { label: "أعمالنا", href: "#portfolio" },
  { label: "آراء العملاء", href: "#testimonials" },
];

export default function Home() {
  const { scrollYProgress } = useScroll();
  const yHero = useTransform(scrollYProgress, [0, 1], [0, 300]);
  const opacityHero = useTransform(scrollYProgress, [0, 0.2], [1, 0]);
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    // Force dark mode
    document.documentElement.classList.add("dark");
    
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden bg-noise relative">
      {/* Navigation */}
      <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${isScrolled ? 'bg-background/80 backdrop-blur-md border-b border-white/5 py-4' : 'bg-transparent py-6'}`}>
        <div className="container mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Hexagon className="text-primary w-8 h-8" />
            <span className="font-black text-2xl tracking-tighter text-gradient-gold">روائع.</span>
          </div>
          
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <a key={link.label} href={link.href} className="text-sm font-medium text-foreground/80 hover:text-primary transition-colors">
                {link.label}
              </a>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-4">
            <Button variant="outline" className="border-primary/30 hover:border-primary text-primary hover:bg-primary/10 rounded-full px-6">
              تسجيل الدخول
            </Button>
            <Button className="bg-primary text-primary-foreground rounded-full px-6 hover:bg-primary/90">
              ابدأ مشروعك
            </Button>
          </div>

          <button className="md:hidden text-foreground" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            {mobileMenuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-40 bg-background/95 backdrop-blur-xl pt-24 px-6 md:hidden"
          >
            <div className="flex flex-col gap-6 text-center">
              {navLinks.map((link) => (
                <a 
                  key={link.label} 
                  href={link.href} 
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-xl font-bold text-foreground/90 hover:text-primary transition-colors border-b border-white/5 pb-4"
                >
                  {link.label}
                </a>
              ))}
              <div className="flex flex-col gap-4 mt-8">
                <Button variant="outline" className="border-primary/30 text-primary w-full rounded-full py-6">
                  تسجيل الدخول
                </Button>
                <Button className="bg-primary text-primary-foreground w-full rounded-full py-6">
                  ابدأ مشروعك
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Section */}
      <section id="hero" className="relative min-h-screen flex items-center pt-20 overflow-hidden bg-pattern-subtle">
        {/* Glow effects */}
        <div className="absolute top-1/4 -right-1/4 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 -left-1/4 w-[500px] h-[500px] bg-secondary/20 rounded-full blur-[100px] pointer-events-none" />

        <div className="container mx-auto px-6 relative z-10">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <motion.div 
              initial="hidden"
              animate="visible"
              variants={stagger}
              className="max-w-2xl"
            >
              <motion.div variants={fadeIn} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/30 border border-secondary/50 text-primary mb-8 backdrop-blur-sm">
                <Star className="w-4 h-4 fill-primary" />
                <span className="text-sm font-semibold tracking-wide">الوكالة الرائدة في الشرق الأوسط</span>
              </motion.div>
              
              <motion.h1 variants={fadeIn} className="text-5xl md:text-7xl lg:text-8xl font-black leading-[1.1] mb-6">
                نصنع <span className="text-gradient-gold">الفخامة</span><br />
                في العالم الرقمي.
              </motion.h1>
              
              <motion.p variants={fadeIn} className="text-lg md:text-xl text-muted-foreground mb-10 leading-relaxed max-w-lg">
                نحن لا نصمم مجرد مواقع وتطبيقات، بل نبني تجارب رقمية فاخرة تعكس رقي علامتك التجارية وتترك أثراً لا يُنسى في ذهن كل زائر.
              </motion.p>
              
              <motion.div variants={fadeIn} className="flex flex-wrap items-center gap-4">
                <Button size="lg" className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-full px-8 h-14 text-lg font-bold">
                  اكتشف خدماتنا
                </Button>
                <Button size="lg" variant="outline" className="rounded-full px-8 h-14 text-lg font-bold border-white/10 hover:bg-white/5 gap-2 group">
                  <PlayCircle className="w-5 h-5 text-primary group-hover:scale-110 transition-transform" />
                  شاهد العرض
                </Button>
              </motion.div>
            </motion.div>

            <motion.div 
              style={{ y: yHero, opacity: opacityHero }}
              className="relative hidden lg:block h-[700px] w-full rounded-[2.5rem] overflow-hidden border border-white/10 shadow-2xl shadow-primary/5"
            >
              <div className="absolute inset-0 bg-gradient-to-tr from-secondary/80 to-transparent z-10 mix-blend-overlay" />
              <img 
                src="/images/hero-architecture.jpg" 
                alt="Luxury Arabic Architecture" 
                className="absolute inset-0 w-full h-full object-cover object-center grayscale-[0.2]"
              />
              
              {/* Floating element */}
              <motion.div 
                animate={{ y: [0, -20, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="absolute bottom-12 right-12 z-20 bg-background/80 backdrop-blur-xl border border-white/10 p-6 rounded-2xl max-w-[280px]"
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
                    <Compass className="text-primary w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-lg">تصميم دقيق</h4>
                    <p className="text-sm text-muted-foreground">التفات لكل التفاصيل</p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Vision Section */}
      <section id="vision" className="py-32 bg-secondary/10 relative">
        <div className="container mx-auto px-6">
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={stagger}
            className="text-center max-w-4xl mx-auto"
          >
            <motion.h2 variants={fadeIn} className="text-4xl md:text-6xl font-black mb-8 text-gradient-gold">
              رؤيتنا تتجاوز المألوف
            </motion.h2>
            <motion.p variants={fadeIn} className="text-xl md:text-2xl text-muted-foreground leading-relaxed">
              ندرك أن الأصالة العربية تكمن في الجوهر، والحداثة تكمن في الأسلوب. في "روائع"، نمزج بين عراقة الفن العربي وقوة التكنولوجيا الحديثة لنقدم لك تحفاً رقمية تنبض بالحياة.
            </motion.p>
          </motion.div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="py-32 relative">
        <div className="container mx-auto px-6">
          <div className="flex flex-col md:flex-row justify-between items-end mb-16 gap-8">
            <div className="max-w-2xl">
              <h2 className="text-4xl md:text-5xl font-black mb-6">خدمات ترتقي ل<span className="text-gradient-gold">تطلعاتك</span></h2>
              <p className="text-lg text-muted-foreground">نقدم باقة متكاملة من الحلول الرقمية المصممة خصيصاً للعلامات التجارية الفاخرة.</p>
            </div>
            <Button variant="link" className="text-primary hover:text-primary/80 gap-2 text-lg">
              عرض كل الخدمات <ChevronLeft className="w-5 h-5" />
            </Button>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              {
                title: "تصميم واجهات المستخدم",
                desc: "واجهات فنية تجمع بين الجمال والوظيفة، مصممة بعناية فائقة لتوفير تجربة مستخدم لا تُنسى.",
                icon: <Eye className="w-8 h-8" />,
                img: "/images/service-ui.jpg"
              },
              {
                title: "تطوير التطبيقات والمواقع",
                desc: "بنية برمجية صلبة بأحدث التقنيات لضمان أداء سريع، أمان عالٍ، وموثوقية تامة.",
                icon: <Globe className="w-8 h-8" />,
                img: "/images/service-dev.jpg"
              },
              {
                title: "الهوية البصرية الرقمية",
                desc: "نصيغ شخصية علامتك التجارية في العالم الرقمي بألوان وخطوط تعكس هيبتها ورقيها.",
                icon: <Hexagon className="w-8 h-8" />,
                img: "/images/service-branding.jpg"
              }
            ].map((service, index) => (
              <motion.div 
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.2, duration: 0.6 }}
                className="group relative rounded-3xl overflow-hidden border border-white/5 bg-white/5 hover:bg-white/10 transition-colors"
              >
                <div className="h-64 overflow-hidden relative">
                  <div className="absolute inset-0 bg-background/40 group-hover:bg-background/20 transition-colors z-10" />
                  <img src={service.img} alt={service.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                  <div className="absolute top-6 right-6 z-20 w-14 h-14 rounded-full bg-background/80 backdrop-blur-md flex items-center justify-center text-primary">
                    {service.icon}
                  </div>
                </div>
                <div className="p-8">
                  <h3 className="text-2xl font-bold mb-4 group-hover:text-primary transition-colors">{service.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">{service.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Portfolio Section */}
      <section id="portfolio" className="py-32 bg-background relative overflow-hidden">
        <div className="container mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-20">
            <h2 className="text-4xl md:text-5xl font-black mb-6">أعمال <span className="text-gradient-gold">تتحدث</span> عن نفسها</h2>
            <p className="text-lg text-muted-foreground">نفتخر بسجل حافل من الإنجازات مع نخبة العلامات التجارية والشركات الرائدة.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[1, 2, 3, 4].map((item) => (
              <motion.div 
                key={item}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: item * 0.1, duration: 0.5 }}
                className="group relative aspect-[4/3] rounded-3xl overflow-hidden cursor-pointer"
              >
                <div className="absolute inset-0 bg-secondary/20 mix-blend-overlay z-10 group-hover:opacity-0 transition-opacity duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-background via-background/20 to-transparent z-20 opacity-80 group-hover:opacity-60 transition-opacity duration-500" />
                <img 
                  src={`https://images.unsplash.com/photo-1497366216548-37526070297c?q=80&w=800&auto=format&fit=crop&sig=${item}`} 
                  alt={`Project ${item}`} 
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 grayscale-[0.3] group-hover:grayscale-0"
                />
                <div className="absolute bottom-0 left-0 right-0 p-8 z-30 transform translate-y-4 group-hover:translate-y-0 transition-transform duration-500">
                  <span className="text-primary text-sm font-bold mb-2 block">تطوير منصة رقمية</span>
                  <h3 className="text-3xl font-bold mb-2">مشروع المجد</h3>
                  <p className="text-white/70 opacity-0 group-hover:opacity-100 transition-opacity duration-500 delay-100">تجربة مستخدم استثنائية لعلامة تجارية فاخرة في قطاع التجزئة.</p>
                </div>
              </motion.div>
            ))}
          </div>
          
          <div className="mt-16 text-center">
            <Button variant="outline" className="border-primary text-primary hover:bg-primary hover:text-primary-foreground rounded-full px-10 h-14 text-lg">
              تصفح معرض الأعمال
            </Button>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section id="testimonials" className="py-32 bg-secondary/5 relative">
        <div className="container mx-auto px-6">
          <h2 className="text-4xl md:text-5xl font-black text-center mb-20">يقولون <span className="text-gradient-gold">عنا</span></h2>
          
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { name: "أحمد العبدالله", role: "المدير التنفيذي لشركة أفق", text: "احترافية لا مثيل لها وإبداع يتجاوز التوقعات. روائع ليست مجرد وكالة، بل شريك استراتيجي في نجاحنا." },
              { name: "سارة محمد", role: "مؤسسة علامة لارا", text: "تمكنوا من ترجمة رؤيتنا لهوية بصرية مذهلة وموقع إلكتروني يعكس فخامة منتجاتنا بدقة متناهية." },
              { name: "عمر خالد", role: "مدير التسويق في نماء", text: "الالتزام بالمواعيد والاهتمام بأدق التفاصيل هو ما يميز فريق العمل. تجربة استثنائية من البداية للنهاية." }
            ].map((testimonial, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.2 }}
                className="bg-background/60 backdrop-blur-sm border border-white/5 p-8 rounded-3xl relative"
              >
                <div className="absolute top-0 right-8 -translate-y-1/2 text-primary">
                  <svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M14.017 18L14.017 10.609C14.017 4.905 17.748 1.039 23 0L23.995 2.151C21.563 3.068 20 5.789 20 8H24V18H14.017ZM0 18V10.609C0 4.905 3.748 1.038 9 0L9.996 2.151C7.563 3.068 6 5.789 6 8H9.983L9.983 18L0 18Z" />
                  </svg>
                </div>
                <p className="text-lg text-muted-foreground leading-relaxed mb-8 pt-4">"{testimonial.text}"</p>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-primary/20" />
                  <div>
                    <h4 className="font-bold">{testimonial.name}</h4>
                    <p className="text-sm text-primary/80">{testimonial.role}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-32 relative overflow-hidden">
        <div className="absolute inset-0 bg-secondary/80 mix-blend-multiply" />
        <img 
          src="/images/abstract-luxury.jpg" 
          alt="Abstract Luxury" 
          className="absolute inset-0 w-full h-full object-cover grayscale opacity-30"
        />
        
        <div className="container mx-auto px-6 relative z-10">
          <div className="max-w-4xl mx-auto text-center bg-background/80 backdrop-blur-2xl border border-white/10 p-12 md:p-20 rounded-[3rem] shadow-2xl">
            <h2 className="text-4xl md:text-5xl font-black mb-6">هل أنت مستعد للارتقاء بعلامتك؟</h2>
            <p className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto">
              دعنا نحول رؤيتك إلى واقع رقمي يذهل العالم. تواصل مع خبرائنا اليوم لبدء رحلة التميز.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Button size="lg" className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-full px-10 h-16 text-lg font-bold">
                احجز استشارة مجانية
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-background border-t border-white/5 pt-20 pb-10">
        <div className="container mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2 mb-6">
                <Hexagon className="text-primary w-8 h-8" />
                <span className="font-black text-2xl tracking-tighter text-gradient-gold">روائع.</span>
              </div>
              <p className="text-muted-foreground max-w-sm mb-8 leading-relaxed">
                وكالة إبداعية رقمية متخصصة في صناعة الهويات الفاخرة والتجارب الرقمية الراقية في منطقة الشرق الأوسط.
              </p>
            </div>
            
            <div>
              <h4 className="font-bold text-lg mb-6">روابط سريعة</h4>
              <ul className="space-y-4">
                {navLinks.map((link) => (
                  <li key={link.label}>
                    <a href={link.href} className="text-muted-foreground hover:text-primary transition-colors">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            
            <div>
              <h4 className="font-bold text-lg mb-6">تواصل معنا</h4>
              <ul className="space-y-4 text-muted-foreground">
                <li>الرياض، المملكة العربية السعودية</li>
                <li dir="ltr" className="text-right">hello@rawai.agency</li>
                <li dir="ltr" className="text-right">+966 50 000 0000</li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-white/5 pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
            <p>© 2024 روائع للإبداع الرقمي. جميع الحقوق محفوظة.</p>
            <div className="flex gap-6">
              <a href="#" className="hover:text-primary transition-colors">سياسة الخصوصية</a>
              <a href="#" className="hover:text-primary transition-colors">شروط الاستخدام</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
