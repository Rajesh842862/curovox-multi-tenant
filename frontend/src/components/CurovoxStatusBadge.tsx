import { Tag } from "antd";

export default function CurovoxStatusBadge({ status }: { status: "active" | "inactive" }) {
	return <Tag className={`curovox-status curovox-status-${status}`}>
		<span className="curovox-status-dot" aria-hidden="true" />
		{status === "active" ? "Active" : "Inactive"}
	</Tag>;
}
