import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ddsApi, BrandSettings } from '../../services/ddsApi';

/**
 * Privacy Policy and Terms & Conditions.
 * Company details (legal name, address, contacts, grievance officer, courts city) come from
 * Admin → Brand Settings, so they can be completed without changing code.
 * Written for Indian law: the Digital Personal Data Protection Act 2023 and Rules 2025, the Information
 * Technology Act 2000 and its rules, and the Consumer Protection Act 2019. Have a lawyer review before launch.
 */

const LAST_UPDATED = '5 December 2026';

function useBrand() {
  const [brand, setBrand] = useState<BrandSettings | null>(null);
  useEffect(() => {
    ddsApi
      .getBrandSettings()
      .then((b) => setBrand((b as { data?: BrandSettings })?.data || (b as BrandSettings)))
      .catch(() => setBrand(null));
  }, []);
  const name = brand?.legalEntity || 'DDS Expo AI';
  const platform = brand?.platformName || 'DDS Expo AI';
  const site = brand?.websiteDisplay || brand?.canonicalUrl || 'this website';
  return { brand, name, platform, site };
}

const Shell: React.FC<{ title: string; intro: React.ReactNode; children: React.ReactNode }> = ({ title, intro, children }) => (
  <div className="bg-white">
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6 text-brand-ink leading-relaxed [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:pt-4 [&_h3]:font-bold [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1 [&_p]:text-[15px] [&_li]:text-[15px]">
      <header className="space-y-2 border-b border-brand-border pb-5">
        <h1 className="text-3xl sm:text-4xl font-extrabold">{title}</h1>
        <p className="text-sm text-brand-muted">Last updated: {LAST_UPDATED}</p>
        <div className="text-base text-brand-muted">{intro}</div>
      </header>
      {children}
      <footer className="border-t border-brand-border pt-5 text-sm text-brand-muted flex flex-wrap gap-4">
        <Link to="/privacy" className="font-bold text-brand-primary underline">
          Privacy Policy
        </Link>
        <Link to="/terms" className="font-bold text-brand-primary underline">
          Terms &amp; Conditions
        </Link>
        <Link to="/contact" className="font-bold text-brand-primary underline">
          Contact us
        </Link>
      </footer>
    </article>
  </div>
);

const ContactBlock: React.FC<{ brand: BrandSettings | null; name: string }> = ({ brand, name }) => (
  <div className="rounded-xl border border-brand-border bg-brand-surface p-4 text-[15px] space-y-1">
    <p>
      <strong>{name}</strong>
    </p>
    {brand?.registeredAddress ? <p>{brand.registeredAddress}</p> : <p className="text-brand-muted">Registered address: will be published here.</p>}
    {brand?.supportEmail && (
      <p>
        Email:{' '}
        <a className="text-brand-primary underline" href={`mailto:${brand.supportEmail}`}>
          {brand.supportEmail}
        </a>
      </p>
    )}
    {brand?.supportPhone && <p>Phone: {brand.supportPhone}</p>}
    {!brand?.supportEmail && !brand?.supportPhone && (
      <p>
        Use the{' '}
        <Link to="/contact" className="text-brand-primary underline">
          Contact page
        </Link>
        .
      </p>
    )}
  </div>
);

const GrievanceBlock: React.FC<{ brand: BrandSettings | null }> = ({ brand }) => (
  <div className="rounded-xl border border-brand-border bg-brand-surface p-4 text-[15px] space-y-1">
    <p>
      <strong>Grievance Officer</strong>
    </p>
    {brand?.grievanceOfficerName || brand?.grievanceOfficerEmail ? (
      <>
        {brand.grievanceOfficerName && <p>{brand.grievanceOfficerName}</p>}
        {brand.grievanceOfficerEmail && (
          <p>
            Email:{' '}
            <a className="text-brand-primary underline" href={`mailto:${brand.grievanceOfficerEmail}`}>
              {brand.grievanceOfficerEmail}
            </a>
          </p>
        )}
      </>
    ) : (
      <p className="text-brand-muted">
        The Grievance Officer&apos;s name and email will be published here. Until then, write to us through the{' '}
        <Link to="/contact" className="text-brand-primary underline">
          Contact page
        </Link>
        .
      </p>
    )}
    <p className="text-sm text-brand-muted">We acknowledge complaints within 24 hours and aim to resolve them within 15 days.</p>
  </div>
);

export const PrivacyPolicyPage: React.FC = () => {
  const { brand, name, platform, site } = useBrand();
  return (
    <Shell
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what personal data {name} (“DDS”, “we”) collects through {platform} ({site}), why, who sees it, how long we keep it, and
          your rights under India&apos;s Digital Personal Data Protection Act, 2023 and the Information Technology Act, 2000.
        </p>
      }
    >
      <section>
        <h2>1. Who we are</h2>
        <p>
          {platform} is a service run by {name}. Customers tell us what they need (by voice or by tapping choices), our team calls them, and
          freelancers verified by our team do the work. For the personal data described here, {name} is the “Data Fiduciary”.
        </p>
        <ContactBlock brand={brand} name={name} />
      </section>

      <section>
        <h2>2. What we collect</h2>
        <h3>Customers</h3>
        <ul>
          <li>Your name, mobile number, WhatsApp number, email (optional), business or shop name, type of business, city, and the best time to call you.</li>
          <li>What you order: your choices, descriptions, the photos, logos and files you send, and messages on your order.</li>
          <li>
            <strong>Voice notes:</strong> when you use the microphone, we record what you say, turn it into text, and keep the recording with your order so
            our team and your freelancer understand you exactly.
          </li>
          <li>If you create an account: your email, mobile number and password (stored only in scrambled “hashed” form).</li>
        </ul>
        <h3>Freelancers</h3>
        <ul>
          <li>Name, mobile and WhatsApp numbers, city and state, languages, skills, experience, portfolio links and sample work.</li>
          <li>
            Verification documents: photos of your Aadhaar card (front and back), a selfie, and optionally your PAN card. We store only the last 4 digits of
            your Aadhaar number as text. Please upload a <em>masked</em> Aadhaar (first 8 digits hidden) where possible.
          </li>
          <li>Notes from verification calls or interviews, and your order history, ratings and reviews.</li>
        </ul>
        <h3>Everyone</h3>
        <ul>
          <li>Technical data needed to run the website safely: IP address, device and browser type, sign-in records and error logs.</li>
          <li>Cookies that keep you signed in. We do not use advertising or tracking cookies.</li>
        </ul>
      </section>

      <section>
        <h2>3. Why we use it</h2>
        <ul>
          <li>To understand your order, call you about it, agree the details and price, and deliver the work.</li>
          <li>To match your order with a suitable verified freelancer and let you track it.</li>
          <li>To verify freelancers&apos; identity, so customers can trust who works for them.</li>
          <li>To send you updates about your order or verification (on the website, and by phone, SMS, WhatsApp or email).</li>
          <li>To keep the website secure, prevent fraud and misuse, and meet our legal obligations.</li>
        </ul>
        <p>
          We use your data with your consent, which you give when you place an order, create an account or submit verification documents, and for the
          other legitimate uses the law allows. We do <strong>not</strong> sell your personal data, and we do not use it for advertising.
        </p>
      </section>

      <section>
        <h2>4. Who can see your data</h2>
        <ul>
          <li>
            <strong>The DDS team:</strong> authorised staff who handle orders, verification and support.
          </li>
          <li>
            <strong>Your freelancer:</strong> only what they need to do the work — your business name, city, order details, files and voice note. They do not
            see your phone number or email; messages go through {platform}.
          </li>
          <li>
            <strong>Service providers who work for us:</strong> Supabase (database, sign-in and file storage), Google (the Gemini AI service that turns voice
            into text and fills the order form), and our hosting provider. They may process data only on our instructions.
          </li>
          <li>Government or law enforcement bodies, when Indian law requires it.</li>
        </ul>
        <p>
          Some of these providers may store data on servers outside India. Such transfers follow the conditions of the DPDP Act, 2023 and any restrictions
          notified by the Government of India.
        </p>
      </section>

      <section>
        <h2>5. How long we keep it</h2>
        <ul>
          <li>Order details, files, voice notes and messages: while your account or order is active, and afterwards for as long as tax and other laws require.</li>
          <li>Voice notes recorded without placing an order: deleted automatically after 24 hours.</li>
          <li>Freelancer verification documents: while you are a freelancer with us, and deleted within 6 months after your account is closed, unless the law requires us to keep them longer.</li>
          <li>When we no longer need data, we delete it or make it anonymous.</li>
        </ul>
      </section>

      <section>
        <h2>6. How we protect it</h2>
        <p>
          All connections use encryption (HTTPS). Files are kept in private storage that only signed-in, authorised people can open. Passwords are stored
          only as hashes. Access by our team is limited to what each person needs. If a personal data breach happens, we will inform affected people and the
          Data Protection Board of India as the law requires.
        </p>
      </section>

      <section>
        <h2>7. Your rights</h2>
        <p>Under the DPDP Act, 2023 you can:</p>
        <ul>
          <li>ask what personal data we hold about you and who we shared it with;</li>
          <li>ask us to correct, complete or update it;</li>
          <li>ask us to erase it, when it is no longer needed and the law does not require us to keep it;</li>
          <li>withdraw your consent at any time (this does not affect what was done before, and we may then be unable to continue your order);</li>
          <li>nominate another person to exercise these rights if you die or become unable to; and</li>
          <li>complain to our Grievance Officer, and then to the Data Protection Board of India.</li>
        </ul>
        <p>To use any of these rights, contact our Grievance Officer below. We may ask you to confirm who you are first.</p>
        <GrievanceBlock brand={brand} />
      </section>

      <section>
        <h2>8. Children</h2>
        <p>{platform} is for adults (18 years or older) and businesses. We do not knowingly collect data from children.</p>
      </section>

      <section>
        <h2>9. Changes to this policy</h2>
        <p>
          We may update this policy. The date at the top shows the latest version. If a change is important, we will tell you on the website or by
          message before it applies.
        </p>
      </section>
    </Shell>
  );
};

export const TermsPage: React.FC = () => {
  const { brand, name, platform, site } = useBrand();
  const courts = brand?.jurisdictionCity || 'the city of our registered office';
  return (
    <Shell
      title="Terms & Conditions"
      intro={
        <p>
          These terms are an agreement between you and {name} (“DDS”, “we”) for using {platform} ({site}). By placing an order, creating an account or
          working as a freelancer, you agree to them. Please also read our{' '}
          <Link to="/privacy" className="text-brand-primary underline">
            Privacy Policy
          </Link>
          .
        </p>
      }
    >
      <section>
        <h2>1. What {platform} does</h2>
        <p>
          {platform} helps businesses get digital marketing work done — flyers and designs, social media, branding, reels and videos, ads and leads,
          websites and apps — by freelancers whose identity our team has verified. DDS also offers its own ready-made packages.
        </p>
      </section>

      <section>
        <h2>2. Who can use it</h2>
        <p>You must be at least 18 years old and able to make a binding agreement under Indian law. If you order for a business, you confirm you may do so for it.</p>
      </section>

      <section>
        <h2>3. Placing an order</h2>
        <ul>
          <li>An order on the website is a <strong>request</strong>. No payment is taken on the website.</li>
          <li>After you place it, the DDS team calls you to understand your needs and to agree the scope, price, timeline and how you will pay.</li>
          <li>Your order is confirmed only when you agree these with the DDS team. Work starts after that.</li>
          <li>Please give correct contact details. If we cannot reach you, we may cancel the request.</li>
        </ul>
      </section>

      <section>
        <h2>4. Price and payment</h2>
        <ul>
          <li>Prices are not shown on the website. The DDS team tells you the price before you confirm.</li>
          <li>Taxes such as GST apply as per law and will be shown on the invoice DDS gives you.</li>
          <li>Pay only DDS, in the way the DDS team confirms to you. Do not pay a freelancer directly — DDS cannot protect payments made outside DDS.</li>
          <li>For ad campaigns, the ad budget you agree is spent on the ad platforms (for example Facebook, Instagram or Google) and is separate from DDS&apos;s service charge.</li>
        </ul>
      </section>

      <section>
        <h2>5. Delivery, changes and confirmation</h2>
        <ul>
          <li>You can follow every step of your order on the website.</li>
          <li>You can ask for the number of free changes agreed for your order. Further changes may be charged, as agreed with the DDS team.</li>
          <li>When the work is delivered, please check it and tap “I received it”, or ask for changes. If you do not reply within 72 hours of delivery, the order is marked as received.</li>
        </ul>
      </section>

      <section>
        <h2>6. Cancellations and refunds</h2>
        <ul>
          <li>You can cancel an order free of charge before you confirm it with the DDS team.</li>
          <li>After confirmation, cancellations and any refund depend on the work already done and are agreed with the DDS team in writing.</li>
          <li>Money already spent on ad platforms for your campaign cannot be refunded by DDS.</li>
          <li>If a problem is our fault or the freelancer&apos;s, we will redo the work or settle it fairly with you.</li>
        </ul>
      </section>

      <section>
        <h2>7. Your content and the final work</h2>
        <ul>
          <li>You must have the right to use the logos, photos, text and other material you send us, and they must be lawful.</li>
          <li>When the order is completed and fully paid, you own the final delivered designs and videos made for you, except fonts, stock images, music or templates that remain under their own licences.</li>
          <li>We may show finished work in our portfolio only with your permission.</li>
        </ul>
      </section>

      <section>
        <h2>8. Freelancers</h2>
        <ul>
          <li>Freelancers are independent professionals, not DDS employees. They must pass our verification and give true information and documents.</li>
          <li>Freelancers must keep customer information confidential, deliver original work, and not contact customers outside {platform} to take work or payment away from DDS.</li>
          <li>Pay for each order is agreed with the DDS team before work starts.</li>
          <li>We may pause or remove a freelancer for poor quality, missed deadlines, false documents or misconduct.</li>
        </ul>
      </section>

      <section>
        <h2>9. What is not allowed</h2>
        <ul>
          <li>Unlawful, false, hateful, obscene or misleading content, or anything that infringes someone else&apos;s rights.</li>
          <li>Ads that break the law or the rules of the ad platforms (for example false claims or banned products).</li>
          <li>Trying to break, overload or misuse the website, or using someone else&apos;s account.</li>
        </ul>
      </section>

      <section>
        <h2>10. Results and responsibility</h2>
        <ul>
          <li>We work to deliver good results, but we cannot guarantee a particular number of leads, sales, followers or views, because these depend on the market and on the ad platforms.</li>
          <li>As far as the law allows, DDS is not responsible for indirect losses (such as lost profit), and our total responsibility for any order is limited to the amount you paid DDS for that order.</li>
          <li>Nothing in these terms takes away your rights under the Consumer Protection Act, 2019 or other Indian law.</li>
        </ul>
      </section>

      <section>
        <h2>11. Suspension</h2>
        <p>We may suspend or close an account that breaks these terms or the law. You may close your account at any time by contacting us.</p>
      </section>

      <section>
        <h2>12. Law, disputes and complaints</h2>
        <p>
          These terms are governed by the laws of India. Please contact us first so we can try to solve any problem. If it cannot be solved, the courts at{' '}
          {courts} will have jurisdiction.
        </p>
        <GrievanceBlock brand={brand} />
        <ContactBlock brand={brand} name={name} />
      </section>

      <section>
        <h2>13. Changes to these terms</h2>
        <p>We may update these terms. The version on this page applies to new orders from the date shown at the top.</p>
      </section>
    </Shell>
  );
};
