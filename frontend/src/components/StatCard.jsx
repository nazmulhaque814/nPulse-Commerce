
import './StatCard.css'

function StatCard({ title, value, change, icon }) {
  return (
    <article className="stat-card">
      <div className="stat-card-top">
        <span className="stat-card-title">{title}</span>
        <span className="stat-card-icon">{icon}</span>
      </div>

      <h2 className="stat-card-value">{value}</h2>

      <p className="stat-card-footer">
        <span className="stat-card-change">{change}</span>
        <span className="stat-card-muted"> vs. last month</span>
      </p>
    </article>
  )
}

export default StatCard
