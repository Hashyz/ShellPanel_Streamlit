import { useEffect } from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import ThemeToggle from "@/components/ThemeToggle";
import { 
  Terminal, 
  Server, 
  Zap, 
  Calendar, 
  Film, 
  FolderOpen, 
  Users, 
  Key, 
  Check, 
  X,
  ChevronRight,
  Shield,
  Clock,
  BarChart3,
  Globe,
  Lock,
  Rocket,
  Star
} from "lucide-react";

const features = [
  {
    icon: Server,
    title: "Multi-Server Management",
    description: "Connect and manage multiple servers simultaneously with real-time monitoring and status updates."
  },
  {
    icon: Zap,
    title: "AI-Powered Command Intelligence",
    description: "Get intelligent command suggestions and natural language to command translation powered by OpenAI."
  },
  {
    icon: Calendar,
    title: "Automated Task Scheduling",
    description: "Schedule commands and scripts to run automatically at specified intervals with cron-like precision."
  },
  {
    icon: Film,
    title: "Session Recording & Playback",
    description: "Record terminal sessions for training, auditing, and troubleshooting with full playback capabilities."
  },
  {
    icon: FolderOpen,
    title: "Remote File Management",
    description: "Browse, edit, and transfer files directly through the web interface with syntax highlighting."
  },
  {
    icon: Users,
    title: "Team Collaboration",
    description: "Share access with team members, manage permissions, and collaborate on server management tasks."
  }
];

const pricingPlans = [
  {
    name: "FREE",
    price: "$0",
    period: "/month",
    description: "Perfect for personal projects",
    features: [
      { text: "3 servers", included: true },
      { text: "100 commands/day", included: true },
      { text: "Basic terminal access", included: true },
      { text: "Command history (7 days)", included: true },
      { text: "Screen session management", included: true },
      { text: "AI command assistance", included: false },
      { text: "Task automation", included: false },
      { text: "Session recording", included: false },
      { text: "Team collaboration", included: false },
      { text: "API access", included: false },
      { text: "Priority support", included: false }
    ],
    cta: "Get Started",
    ctaLink: "/auth",
    variant: "outline" as const
  },
  {
    name: "PRO",
    price: "$29",
    period: "/month",
    description: "For growing teams and businesses",
    popular: true,
    features: [
      { text: "25 servers", included: true },
      { text: "10,000 commands/day", included: true },
      { text: "Advanced terminal features", included: true },
      { text: "Command history (90 days)", included: true },
      { text: "Screen session management", included: true },
      { text: "AI command assistance", included: true },
      { text: "Task automation", included: true },
      { text: "Session recording (100 hours)", included: true },
      { text: "Team collaboration (5 users)", included: true },
      { text: "API access", included: false },
      { text: "Priority support", included: false }
    ],
    cta: "Start Free Trial",
    ctaLink: "/auth",
    variant: "default" as const
  },
  {
    name: "ENTERPRISE",
    price: "$99",
    period: "/month",
    description: "Unlimited power for large organizations",
    features: [
      { text: "Unlimited servers", included: true },
      { text: "Unlimited commands", included: true },
      { text: "All terminal features", included: true },
      { text: "Unlimited command history", included: true },
      { text: "Screen session management", included: true },
      { text: "AI command assistance", included: true },
      { text: "Advanced automation", included: true },
      { text: "Unlimited session recording", included: true },
      { text: "Team collaboration (unlimited)", included: true },
      { text: "Full API access", included: true },
      { text: "24/7 priority support", included: true }
    ],
    cta: "Contact Sales",
    ctaLink: "/auth",
    variant: "outline" as const
  }
];

export default function Landing() {
  const [, navigate] = useLocation();

  // SEO meta tags
  useEffect(() => {
    document.title = "SSH Automation Panel - Manage Multiple Servers with AI-Powered Intelligence";
    
    // Add meta description
    let metaDescription = document.querySelector('meta[name="description"]');
    if (!metaDescription) {
      metaDescription = document.createElement('meta');
      metaDescription.setAttribute('name', 'description');
      document.head.appendChild(metaDescription);
    }
    metaDescription.setAttribute('content', 'Professional SSH server management platform with AI-powered command intelligence, automated scheduling, session recording, and team collaboration. Start free today.');

    // Add Open Graph tags
    const ogTags = [
      { property: 'og:title', content: 'SSH Automation Panel - Professional Server Management' },
      { property: 'og:description', content: 'Manage multiple servers efficiently with AI-powered command intelligence and automation.' },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'SSH Automation Panel' }
    ];

    ogTags.forEach(tag => {
      let meta = document.querySelector(`meta[property="${tag.property}"]`);
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('property', tag.property);
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', tag.content);
    });

    return () => {
      document.title = "SSH Automation Panel";
    };
  }, []);

  const fadeIn = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5 }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-6 h-6 text-primary" />
            <span className="font-mono font-bold text-xl">SSH Panel</span>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <Button variant="ghost" asChild data-testid="button-landing-login">
              <Link href="/auth">Login</Link>
            </Button>
            <Button asChild data-testid="button-landing-signup">
              <Link href="/auth">Get Started</Link>
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-background pointer-events-none" />
        <div className="container mx-auto px-6 py-24 relative">
          <motion.div 
            className="max-w-3xl mx-auto text-center space-y-6"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <Badge className="mb-4" variant="outline">
              <Rocket className="w-3 h-3 mr-1" />
              Trusted by 10,000+ DevOps Teams
            </Badge>
            <h1 className="text-5xl md:text-6xl font-bold tracking-tight">
              Server Management
              <span className="block text-primary mt-2">Redefined with AI</span>
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Connect, manage, and automate multiple SSH servers from a single powerful interface. 
              Powered by AI intelligence for smarter command execution and automation.
            </p>
            <div className="flex gap-4 justify-center pt-4">
              <Button size="lg" asChild data-testid="button-hero-start-free">
                <Link href="/auth">
                  Start Free
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild data-testid="button-hero-demo">
                <Link href="/auth">
                  View Demo
                </Link>
              </Button>
            </div>
            <div className="flex items-center justify-center gap-8 pt-8 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-success" />
                <span>Enterprise Security</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-success" />
                <span>99.9% Uptime</span>
              </div>
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-success" />
                <span>Global Infrastructure</span>
              </div>
            </div>
          </motion.div>

          {/* Terminal Preview */}
          <motion.div 
            className="mt-16 max-w-5xl mx-auto"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, duration: 0.6 }}
          >
            <div className="rounded-lg border bg-card shadow-2xl overflow-hidden">
              <div className="bg-muted px-4 py-2 flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-destructive" />
                  <div className="w-3 h-3 rounded-full bg-warning" />
                  <div className="w-3 h-3 rounded-full bg-success" />
                </div>
                <span className="text-xs text-muted-foreground ml-2 font-mono">ssh-panel.terminal</span>
              </div>
              <div className="p-6 bg-[#0d1117] font-mono text-sm">
                <div className="text-success mb-2">[Connected to production-server-01]</div>
                <div className="flex items-center gap-2">
                  <span className="text-primary">$</span>
                  <span className="text-foreground">deploy latest build to production cluster</span>
                </div>
                <div className="text-muted-foreground mt-2">
                  <div>→ AI translating to commands...</div>
                  <div className="mt-1">→ Executing: git pull origin main && npm run build && pm2 restart all</div>
                  <div className="mt-1 text-success">✓ Deployment completed successfully</div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 bg-muted/30">
        <div className="container mx-auto px-6">
          <motion.div 
            className="text-center space-y-4 mb-16"
            {...fadeIn}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold">
              Everything You Need for Server Management
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              From basic SSH access to advanced automation and team collaboration, 
              we've got you covered with enterprise-grade features.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1, duration: 0.5 }}
                viewport={{ once: true }}
              >
                <Card className="h-full hover-elevate">
                  <CardHeader>
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                      <feature.icon className="w-6 h-6 text-primary" />
                    </div>
                    <CardTitle className="text-lg">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription>{feature.description}</CardDescription>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-24">
        <div className="container mx-auto px-6">
          <motion.div 
            className="text-center space-y-4 mb-16"
            {...fadeIn}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-bold">
              Simple, Transparent Pricing
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Choose the plan that fits your needs. Upgrade or downgrade anytime.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {pricingPlans.map((plan, index) => (
              <motion.div
                key={plan.name}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1, duration: 0.5 }}
                viewport={{ once: true }}
                className={plan.popular ? "relative" : ""}
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-0 right-0 flex justify-center z-10">
                    <Badge className="bg-primary text-primary-foreground">
                      <Star className="w-3 h-3 mr-1" />
                      Most Popular
                    </Badge>
                  </div>
                )}
                <Card className={`h-full ${plan.popular ? 'border-primary shadow-lg' : ''}`}>
                  <CardHeader className="text-center pb-8">
                    <CardTitle className="text-2xl">{plan.name}</CardTitle>
                    <CardDescription className="mt-2">{plan.description}</CardDescription>
                    <div className="mt-4">
                      <span className="text-4xl font-bold">{plan.price}</span>
                      <span className="text-muted-foreground">{plan.period}</span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {plan.features.map((feature) => (
                      <div key={feature.text} className="flex items-center gap-3">
                        {feature.included ? (
                          <Check className="w-4 h-4 text-success flex-shrink-0" />
                        ) : (
                          <X className="w-4 h-4 text-muted-foreground/50 flex-shrink-0" />
                        )}
                        <span className={feature.included ? "" : "text-muted-foreground/50"}>
                          {feature.text}
                        </span>
                      </div>
                    ))}
                  </CardContent>
                  <CardFooter className="pt-6">
                    <Button 
                      className="w-full" 
                      variant={plan.variant}
                      asChild
                      data-testid={`button-pricing-${plan.name.toLowerCase()}`}
                    >
                      <Link href={plan.ctaLink}>{plan.cta}</Link>
                    </Button>
                  </CardFooter>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-24 bg-muted/30">
        <div className="container mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {[
              { icon: Server, value: "50M+", label: "Commands Executed" },
              { icon: Users, value: "10K+", label: "Active Teams" },
              { icon: Globe, value: "150+", label: "Countries" },
              { icon: BarChart3, value: "99.9%", label: "Uptime SLA" }
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                className="text-center"
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.1, duration: 0.5 }}
                viewport={{ once: true }}
              >
                <stat.icon className="w-8 h-8 text-primary mx-auto mb-3" />
                <div className="text-3xl font-bold">{stat.value}</div>
                <div className="text-muted-foreground">{stat.label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24">
        <div className="container mx-auto px-6">
          <motion.div 
            className="bg-primary rounded-2xl p-12 text-center text-primary-foreground"
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
          >
            <Lock className="w-12 h-12 mx-auto mb-6 opacity-80" />
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Ready to Transform Your Server Management?
            </h2>
            <p className="text-lg opacity-90 max-w-2xl mx-auto mb-8">
              Join thousands of teams who've simplified their SSH workflows with our powerful automation platform. 
              Start your free trial today - no credit card required.
            </p>
            <div className="flex gap-4 justify-center">
              <Button 
                size="lg" 
                variant="secondary"
                asChild
                data-testid="button-cta-start"
              >
                <Link href="/auth">
                  Start Free Trial
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                className="bg-transparent border-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/10"
                asChild
                data-testid="button-cta-contact"
              >
                <Link href="/auth">Contact Sales</Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-12">
        <div className="container mx-auto px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Terminal className="w-5 h-5 text-primary" />
              <span className="font-mono text-sm">SSH Automation Panel</span>
            </div>
            <p className="text-sm text-muted-foreground text-center">
              © 2024 SSH Panel. All rights reserved. | Terms | Privacy | Security
            </p>
            <div className="flex gap-4">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/auth">Support</Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/auth">Documentation</Link>
              </Button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}