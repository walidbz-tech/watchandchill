import { Link } from "react-router-dom";
import { Item } from "../api";

export default function MediaCard({ item }: { item: Item }) {
  return (
    <Link to={`/${item.kind}/${item.id}`} className="card">
      {item.poster ? (
        <img src={item.poster} alt={item.title} loading="lazy" />
      ) : (
        <div className="noimg">Pas d'affiche</div>
      )}
      <div className="card-info">
        <strong>{item.title}</strong>
        <span>{item.year}</span>
      </div>
    </Link>
  );
}
