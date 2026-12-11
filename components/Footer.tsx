import React from "react";
import Link from "next/link";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full border-t border-slate-200/80 bg-white py-10 dark:border-slate-800 dark:bg-slate-950 transition-colors">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 text-center">
        {/* 沈伯簡單介紹卡 */}
        <div className="mx-auto mb-8 max-w-xl rounded-2xl border border-[#455230]/25 bg-[#EBEBD8]/70 px-5 py-4 text-center dark:border-amber-400/30 dark:bg-slate-900">
          <p className="text-sm font-bold text-[#455230] dark:text-amber-300">
            沈伯 aka シン
          </p>
          <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-200">
            北漂社畜／接案剪輯師／專業鏟屎官
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            電影、影集、電玩補坑中，記錄看過、玩過之後最真實的心得。
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-semibold">
            <Link
              href="/about"
              className="text-[#455230] underline decoration-[#455230]/40 underline-offset-2 hover:decoration-[#455230] dark:text-amber-300 dark:decoration-amber-300/50"
            >
              關於沈伯
            </Link>
            <a
              href="https://www.facebook.com/bohsuanmoviediary"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#455230] underline decoration-[#455230]/40 underline-offset-2 hover:decoration-[#455230] dark:text-amber-300 dark:decoration-amber-300/50"
            >
              FB｜影視戴爾瑞
            </a>
            <a
              href="https://www.instagram.com/bh_moviediary"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#455230] underline decoration-[#455230]/40 underline-offset-2 hover:decoration-[#455230] dark:text-amber-300 dark:decoration-amber-300/50"
            >
              IG｜bh_moviediary
            </a>
          </div>
        </div>

        {/* 導航連結置中 */}
        <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-400">
          <Link href="/" className="hover:text-amber-600 dark:hover:text-amber-400">
            首頁
          </Link>
          <Link href="/about" className="hover:text-amber-600 dark:hover:text-amber-400">
            關於我們
          </Link>
          <Link href="/contact" className="hover:text-amber-600 dark:hover:text-amber-400">
            聯絡我們
          </Link>
          <Link href="/privacy" className="hover:text-amber-600 dark:hover:text-amber-400">
            隱私權政策 (Privacy)
          </Link>
        </div>

        {/* 底部版權置中 */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/60 text-xs text-slate-600 dark:text-slate-400">
          © {currentYear} 影視戴爾瑞. All rights reserved. 內容均為原創評論，未經授權禁止轉載。
        </div>
      </div>
    </footer>
  );
}