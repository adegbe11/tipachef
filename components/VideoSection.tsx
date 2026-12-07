import YouTubeLite from "./YouTubeLite";

export default function VideoSection() {
  return (
    <section
      className="py-14 md:py-20"
      style={{ background: "linear-gradient(180deg,#0d0c0a 0%,#0f0e0b 100%)" }}
    >
      <div className="content-container">

        {/* Header */}
        <div className="text-center mb-10">
          <p className="eyebrow mb-4">See it in action</p>
          <h2
            className="font-display text-ivory leading-tight"
            style={{ fontSize: "clamp(2rem, 4vw, 3.2rem)", fontWeight: 300 }}
          >
            Watch how it works
          </h2>
        </div>

        {/* Video embed */}
        <div
          style={{
            position: "relative",
            maxWidth: "820px",
            margin: "0 auto",
            borderRadius: "24px",
            overflow: "hidden",
            border: "2px solid rgba(201,169,110,0.18)",
            boxShadow:
              "6px 6px 0 rgba(201,169,110,0.08), " +
              "0 40px 80px rgba(0,0,0,0.65), " +
              "inset 0 1px 0 rgba(255,255,255,0.05)",
          }}
        >
          <YouTubeLite id="vQq_v6-lKdM" title="Tip a Chef | Chefs Are Finally Getting Tipped Directly" />
        </div>

      </div>
    </section>
  );
}
