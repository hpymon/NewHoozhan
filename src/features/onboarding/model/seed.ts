import type { JourneyState } from "./onboarding.ts";

// V24 demo paths, resources and initial progress.
export const journeySeed: JourneyState = {
  "paths": {
    "Backend": {
      "id": "path_Backend",
      "job": "Backend",
      "title": "مسیر شروع توسعه‌دهنده Backend",
      "stages": [
        {
          "id": "s1",
          "title": "آشنایی با سازمان",
          "subtitle": "افراد، ابزارها و قوانین اولیه",
          "tasks": [
            {
              "id": "t1",
              "title": "آشنایی با تیم و لیدر",
              "resourceIds": [
                "r1",
                "r2"
              ]
            },
            {
              "id": "t2",
              "title": "مطالعه راهنمای شروع",
              "resourceIds": [
                "r2"
              ]
            }
          ]
        },
        {
          "id": "s2",
          "title": "معماری و سرویس‌ها",
          "subtitle": "ساختار Core، API و قرارداد سرویس",
          "tasks": [
            {
              "id": "t3",
              "title": "شناخت معماری Backend محصول",
              "resourceIds": [
                "r2",
                "r5"
              ]
            },
            {
              "id": "t4",
              "title": "مرور قرارداد API و اعتبارسنجی‌ها",
              "resourceIds": [
                "r5"
              ]
            }
          ]
        },
        {
          "id": "s3",
          "title": "توسعه عملی",
          "subtitle": "بررسی منطق سرویس و تمرین کدنویسی",
          "tasks": [
            {
              "id": "t5",
              "title": "بررسی منطق ثبت حادثه در سرویس",
              "resourceIds": [
                "r3",
                "r5"
              ]
            },
            {
              "id": "t6",
              "title": "مرور ورودی و خروجی سرویس با منتور",
              "resourceIds": [
                "r5"
              ]
            }
          ]
        },
        {
          "id": "s4",
          "title": "آمادگی توسعه",
          "subtitle": "دسترسی‌ها و آماده‌سازی اولین تغییر",
          "tasks": [
            {
              "id": "t7",
              "title": "مرور دسترسی‌های مخزن کد و محیط توسعه",
              "resourceIds": [
                "r2"
              ]
            },
            {
              "id": "t8",
              "title": "آماده‌سازی اولین تغییر و مرور کد",
              "resourceIds": [
                "r5"
              ]
            }
          ]
        }
      ]
    },
    "Frontend": {
      "id": "path_Frontend",
      "job": "Frontend",
      "title": "مسیر شروع توسعه‌دهنده Frontend",
      "stages": [
        {
          "id": "s1",
          "title": "آشنایی با سازمان",
          "subtitle": "افراد، ابزارها و قوانین اولیه",
          "tasks": [
            {
              "id": "t1",
              "title": "آشنایی با تیم و لیدر",
              "resourceIds": [
                "r1",
                "r2"
              ]
            },
            {
              "id": "t2",
              "title": "مطالعه راهنمای شروع",
              "resourceIds": [
                "r2"
              ]
            }
          ]
        },
        {
          "id": "s2",
          "title": "رابط کاربری و API",
          "subtitle": "شناخت گردش‌های کاربری و قرارداد سرویس",
          "tasks": [
            {
              "id": "t3",
              "title": "شناخت گردش کاربری محصول",
              "resourceIds": [
                "r2",
                "r3"
              ]
            },
            {
              "id": "t4",
              "title": "مرور قرارداد APIهای مورد استفاده رابط",
              "resourceIds": [
                "r5"
              ]
            }
          ]
        },
        {
          "id": "s3",
          "title": "پیاده‌سازی رابط",
          "subtitle": "تمرین فرم و وضعیت‌های خطا",
          "tasks": [
            {
              "id": "t5",
              "title": "بررسی فرم ثبت حادثه و وضعیت‌های آن",
              "resourceIds": [
                "r3"
              ]
            },
            {
              "id": "t6",
              "title": "تمرین اتصال فرم به سرویس",
              "resourceIds": [
                "r5"
              ]
            }
          ]
        },
        {
          "id": "s4",
          "title": "آمادگی توسعه رابط",
          "subtitle": "دسترسی و مرور اولین تغییر",
          "tasks": [
            {
              "id": "t7",
              "title": "مرور دسترسی‌های Frontend محصول",
              "resourceIds": [
                "r2"
              ]
            },
            {
              "id": "t8",
              "title": "مرور سناریوهای کاربری و خطاها",
              "resourceIds": [
                "r4"
              ]
            }
          ]
        }
      ]
    },
    "تحلیلگر": {
      "id": "path_تحلیلگر",
      "job": "تحلیلگر",
      "title": "مسیر شروع تحلیلگر",
      "stages": [
        {
          "id": "s1",
          "title": "آشنایی با سازمان",
          "subtitle": "افراد، ابزارها و قوانین اولیه",
          "tasks": [
            {
              "id": "t1",
              "title": "آشنایی با تیم و لیدر",
              "resourceIds": [
                "r1",
                "r2"
              ]
            },
            {
              "id": "t2",
              "title": "مطالعه راهنمای شروع",
              "resourceIds": [
                "r2"
              ]
            }
          ]
        },
        {
          "id": "s2",
          "title": "شناخت فرایند کسب‌وکار",
          "subtitle": "قوانین و سناریوهای محصول",
          "tasks": [
            {
              "id": "t3",
              "title": "مرور جریان ثبت حادثه",
              "resourceIds": [
                "r3"
              ]
            },
            {
              "id": "t4",
              "title": "شناخت قواعد و سناریوهای خسارت",
              "resourceIds": [
                "r4"
              ]
            }
          ]
        },
        {
          "id": "s3",
          "title": "تحلیل عملی",
          "subtitle": "تدوین نیازمندی و معیار پذیرش",
          "tasks": [
            {
              "id": "t5",
              "title": "تحلیل یک سناریوی واقعی خسارت",
              "resourceIds": [
                "r3",
                "r4"
              ]
            },
            {
              "id": "t6",
              "title": "مرور نیازمندی و معیار پذیرش با منتور",
              "resourceIds": [
                "r4"
              ]
            }
          ]
        },
        {
          "id": "s4",
          "title": "آمادگی تحلیل",
          "subtitle": "آماده‌سازی اولین مستند نیازمندی",
          "tasks": [
            {
              "id": "t7",
              "title": "مرور دسترسی‌ها و فرایندهای تیم",
              "resourceIds": [
                "r2"
              ]
            },
            {
              "id": "t8",
              "title": "آماده‌سازی مستند سناریو و بررسی آن",
              "resourceIds": [
                "r3"
              ]
            }
          ]
        }
      ]
    },
    "تستر": {
      "id": "path_تستر",
      "job": "تستر",
      "title": "مسیر شروع کارشناس تست",
      "stages": [
        {
          "id": "s1",
          "title": "آشنایی با سازمان",
          "subtitle": "افراد، ابزارها و قوانین اولیه",
          "tasks": [
            {
              "id": "t1",
              "title": "آشنایی با تیم و لیدر",
              "resourceIds": [
                "r1",
                "r2"
              ]
            },
            {
              "id": "t2",
              "title": "مطالعه راهنمای شروع",
              "resourceIds": [
                "r2"
              ]
            }
          ]
        },
        {
          "id": "s2",
          "title": "محصول و سناریوهای تست",
          "subtitle": "شناخت فرایند خسارت و موارد آزمون",
          "tasks": [
            {
              "id": "t3",
              "title": "شناخت جریان ثبت حادثه و پرونده خسارت",
              "resourceIds": [
                "r3",
                "r4"
              ]
            },
            {
              "id": "t4",
              "title": "مرور چک‌لیست و سناریوهای تست",
              "resourceIds": [
                "r4"
              ]
            }
          ]
        },
        {
          "id": "s3",
          "title": "اجرای تست عملی",
          "subtitle": "آزمون سناریو و ثبت نتایج",
          "tasks": [
            {
              "id": "t5",
              "title": "اجرای یک سناریوی تست",
              "resourceIds": [
                "r4"
              ]
            },
            {
              "id": "t6",
              "title": "ثبت نتیجه و بررسی خطاها با منتور",
              "resourceIds": [
                "r3",
                "r4"
              ]
            }
          ]
        },
        {
          "id": "s4",
          "title": "آمادگی QA",
          "subtitle": "آماده‌سازی دسترسی و سناریوهای رگرسیون",
          "tasks": [
            {
              "id": "t7",
              "title": "مرور دسترسی‌های محیط تست",
              "resourceIds": [
                "r2"
              ]
            },
            {
              "id": "t8",
              "title": "آماده‌سازی چک‌لیست رگرسیون",
              "resourceIds": [
                "r4"
              ]
            }
          ]
        }
      ]
    }
  },
  "resources": [
    {
      "id": "r1",
      "title": "آشنایی با هوژان و امکانات آن",
      "docId": "d2",
      "time": "۵ دقیقه"
    },
    {
      "id": "r2",
      "title": "ساختار تیم و فرایندهای Core",
      "docId": "d2",
      "time": "۷ دقیقه"
    },
    {
      "id": "r3",
      "title": "راهنمای ثبت حادثه",
      "docId": "d1",
      "time": "۸ دقیقه"
    },
    {
      "id": "r4",
      "title": "چک‌لیست ثبت خسارت",
      "docId": "d4",
      "time": "۶ دقیقه"
    },
    {
      "id": "r5",
      "title": "راهنمای سرویس‌های اصلی",
      "docId": "d3",
      "time": "۱۰ دقیقه"
    }
  ],
  "overrides": {
    "p1": [
      {
        "id": "x1",
        "title": "مرور یک نمونه واقعی Java با منتور",
        "stageId": "s3",
        "resourceIds": [
          "r5"
        ]
      }
    ]
  },
  "done": {
    "p1": [
      "t1",
      "t2",
      "t3"
    ],
    "p3": [
      "t1",
      "t2",
      "t3",
      "t5"
    ]
  },
  "read": {
    "p1": [
      "r1"
    ]
  }
};
