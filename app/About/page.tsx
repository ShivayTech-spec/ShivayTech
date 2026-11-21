
import AboutHero from "../../components/About/abouthero";
import OurStory from "../../components/About/ourstory";
import HowWeWork from "../../components/About/howwework";
import CTA from "../../components/sections/cta";

export default function AboutPage() {
  return (
    <main className="about-page">

      <section className="about-hero-section">
        <AboutHero />
      </section>

      <section className="about-ourstory-section">
        <OurStory/>
      </section>

         <section className="about-howwework-section">
        <HowWeWork/>
      </section>

       {/* <section className="cta-section">
              <CTA/>
            </section> */}

      {/* More About sections will go here */}

    </main>
  );
}
