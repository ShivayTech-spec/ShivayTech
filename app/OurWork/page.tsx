import WorkHero from "@/components/OurWork/WorkHero";
import TemplatesShowcase from "@/components/OurWork/TemplateShowcase";

export default function AboutPage() {
  return (
    <main className="about-page">

      <section className="OurWork-hero-section">
        <WorkHero/>
      </section>
      

  <section className="OurWork-templates-section">
        <TemplatesShowcase/>
      </section>
      {/* More About sections will go here */}

    </main>
  );
}
