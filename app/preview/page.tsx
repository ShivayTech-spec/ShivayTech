import DynamicSections from "../../components/DynamicSections"

export default function PreviewPage() {
  return (
    <div style={{ padding: "160px 0 80px", background: "white", color: "black", minHeight: "60vh" }}>
      <DynamicSections page="home" />
    </div>
  )
}