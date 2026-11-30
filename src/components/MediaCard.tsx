import { Link } from "react-router-dom";
import { Item } from "../api";

export default function MediaCard({ item, subtitle }: { item: Item; subtitle?: string }) {
  return (
    <Link to={`/${item.kind}/${item.id}`} className="card">
      {item.poster ? (
        <img src={item.poster} alt={item.title} loading="lazy" />
      ) : (
        <div className="noimg">No poster</div>
      )}
      <div className="card-info">
        <strong>{item.title}</strong>
        <span>{item.year}</span>
        {subtitle && <span className="next-up">{subtitle}</span>}
      </div>
    </Link>
  );
}
