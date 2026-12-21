import type { ReactNode } from "react";
import { Card, Col, Row } from "antd";

export interface AdminSummaryCard {
	label: string;
	value: number | undefined;
	tone: string;
	icon: ReactNode;
}

interface AdminSummaryCardsProps {
	cards: AdminSummaryCard[];
	loading: boolean;
	xlSpan: number;
	className?: string;
}

export default function AdminSummaryCards({
	cards,
	loading,
	xlSpan,
	className,
}: AdminSummaryCardsProps) {
	return (
		<Row gutter={[16, 16]} className={className}>
			{cards.map((card) => (
				<Col xs={12} sm={12} xl={xlSpan} key={card.label}>
					<Card className={`admin-stat-card admin-stat-${card.tone}`} loading={loading}>
						<div className="admin-stat-content">
							<span className="admin-stat-icon" aria-hidden="true">{card.icon}</span>
							<div>
								<div className="admin-stat-title">{card.label}</div>
								<strong className="admin-stat-value">{card.value ?? 0}</strong>
							</div>
						</div>
					</Card>
				</Col>
			))}
		</Row>
	);
}
