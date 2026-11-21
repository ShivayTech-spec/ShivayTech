import ContactHero from "../../components/Contact/ContactHero"
import ContactForm from "../../components/Contact/ContactForm"
import WhatHappensNext from "@/components/Contact/WhatHappensNext";


export default function AboutPage() {
  return (
    <main className="about-page">

      <section className="Contact-hero-section">
        <ContactHero/>
      </section>
      

       <section className="Contact-Form-section">
        <ContactForm/>
      </section>

        <section className="Contact-WhatNext-section">
        <WhatHappensNext/>
      </section>

    </main>
  );
}
