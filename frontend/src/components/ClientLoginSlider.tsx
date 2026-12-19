import "swiper/css";
import "swiper/css/pagination";
import { A11y, Autoplay, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import { useMemo, useState } from "react";

const healthcareImages = [
	{
		id: 1,
		src: "https://nurse.ancorathemes.com/wp-content/uploads/2025/10/custom-img-34.jpg",
		alt: "Nurse caring for patient",
	},
	{
		id: 2,
		src: "https://nurse.ancorathemes.com/wp-content/uploads/2025/10/background-08.jpg",
		alt: "Hospital background",
	},
	{
		id: 3,
		src: "https://img.freepik.com/free-photo/confident-female-doctor-with-reports-clipboard-standing-against-male-patient-hospital_662251-3027.jpg?t=st=1774346127~exp=1774349727~hmac=48fdc5d8232ebe686413c26e4e03f5b6af4fc10a00f85c8ee126b813d4dc016a&w=700&q=100",
		alt: "Female doctor with clipboard",
	},
	{
		id: 4,
		src: "https://img.freepik.com/premium-photo/smiling-female-caregiver-helping-senior-woman-walking-with-walker-assistance-rehabilitation-health-concept_35674-24449.jpg?ga=GA1.1.1857161212.1774346041&semt=ais_hybrid&w=740&q=100",
		alt: "Caregiver helping senior woman",
	},
	{
		id: 5,
		src: "https://img.freepik.com/free-photo/nurse-checking-pulse-female-patient-s-wrist_23-2147861479.jpg?ga=GA1.1.1857161212.1774346041&semt=ais_hybrid&w=720&q=100",
		alt: "Nurse checking patient pulse",
	},
	{
		id: 6,
		src: "https://img.freepik.com/premium-photo/young-indian-nurse-smiling-standing-front-medical-equipment_299154-5483.jpg?ga=GA1.1.1857161212.1774346041&semt=ais_hybrid&w=740&q=100",
		alt: "Young Indian nurse",
	},
	{
		id: 7,
		src: "https://img.freepik.com/premium-photo/woman-with-stethoscope-around-her-neck-is-smiling-with-elderly-woman_1116403-6188.jpg?ga=GA1.1.1857161212.1774346041&semt=ais_hybrid&w=740&q=100",
		alt: "Nurse with elderly woman",
	},
	{
		id: 8,
		src: "https://img.freepik.com/premium-photo/man-blue-scrubs-stands-hospital-room_862335-426.jpg?ga=GA1.1.1857161212.1774346041&semt=ais_hybrid&w=740&q=100",
		alt: "Male healthcare professional",
	},
] as const;

const slideHeadings = [
	"Connecting Care. Empowering Lives.",
	"Smart Technology. Seamless Healthcare.",
	"Innovation Meets Healthcare.",
	"Compassion in Every Step.",
	"Every Moment. Every Patient.",
	"Empowering Healthcare Professionals.",
	"Better Connections. Better Care.",
	"Transforming the Future of Healthcare.",
] as const;

export default function ClientLoginSlider() {
	const [failedImages, setFailedImages] = useState<Set<number>>(new Set());
	const prefersReducedMotion = useMemo(
		() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
		[],
	);

	return (
		<div className="client-login-slider" aria-label="Healthcare imagery">
			<Swiper
				className="client-login-slider__swiper"
				loop
				allowTouchMove
				autoplay={prefersReducedMotion ? false : { delay: 5000, disableOnInteraction: false }}
				pagination={{ clickable: true }}
				a11y={{
					containerMessage: "Healthcare image slider",
					itemRoleDescriptionMessage: "slide",
					slideLabelMessage: "{{index}} / {{slidesLength}}",
					paginationBulletMessage: "Go to slide {{index}}",
				}}
				modules={[A11y, Autoplay, Pagination]}
			>
				{healthcareImages.map((image, index) => (
					<SwiperSlide key={image.id} className="client-login-slider__slide">
						<>
							{failedImages.has(image.id) ? (
								<div className="client-login-slider__fallback" role="img" aria-label={image.alt} />
							) : (
								<img
									src={image.src}
									alt={image.alt}
									loading={index === 0 ? "eager" : "lazy"}
									decoding="async"
									draggable={false}
									onError={() => setFailedImages((current) => new Set(current).add(image.id))}
								/>
							)}
							<h2 className="client-login-slider__caption">{slideHeadings[index]}</h2>
						</>
					</SwiperSlide>
				))}
			</Swiper>
		</div>
	);
}
