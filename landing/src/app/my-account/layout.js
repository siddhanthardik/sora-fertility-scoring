import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import styles from "./account.module.css";

export const metadata = {
  robots: { index: false, follow: false },
};

export default function MyAccountLayout({ children }) {
  return (
    <div className={styles.container}>
      <Navbar />
      <main className={styles.main}>{children}</main>
      <Footer />
    </div>
  );
}
