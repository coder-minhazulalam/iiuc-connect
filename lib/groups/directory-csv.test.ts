import { describe, expect, it } from "vitest";

import { MAX_DIRECTORY_ROWS, parseDirectoryCsv } from "@/lib/groups/directory-csv";

const HEAD = "student_id,full_name,batch,section";
const errors = (text: string) => {
  const result = parseDirectoryCsv(text);
  return result.ok ? [] : result.errors;
};

describe("parseDirectoryCsv", () => {
  it("reads rows, quoted names, a byte order mark, Windows line ends and blank lines", () => {
    const result = parseDirectoryCsv(
      `﻿${HEAD}\r\n demo-1 ,"Uddin, Rahim",55,4DM\r\n\r\nDEMO-2,"Ayesha ""Asha"" Noor",55,ef\r\n`,
    );
    expect(result).toEqual({
      ok: true,
      rows: [
        { student_id: "DEMO-1", full_name: "Uddin, Rahim", batch: "55", section_letter: "D", section_gender: "M" },
        { student_id: "DEMO-2", full_name: 'Ayesha "Asha" Noor', batch: "55", section_letter: "E", section_gender: "F" },
      ],
    });
  });

  it("takes columns in any order and ignores extra ones", () => {
    const result = parseDirectoryCsv("Phone,Section,Batch,Full_Name,Student_ID\n017,4DM,55,Rahim Uddin,DEMO-1");
    expect(result.ok && result.rows[0]).toEqual({
      student_id: "DEMO-1", full_name: "Rahim Uddin", batch: "55", section_letter: "D", section_gender: "M",
    });
    expect(JSON.stringify(result)).not.toContain("017");
  });

  it("names the missing columns", () => {
    expect(errors("student_id,full_name\nDEMO-1,Rahim")).toEqual(["Missing columns: batch, section."]);
  });

  it("refuses an empty file and one with only a header", () => {
    expect(errors("")).toEqual(["The file is empty."]);
    expect(errors(HEAD)).toEqual(["The file has no students in it."]);
  });

  it("gives the line of every fault, also after a name that spans two lines", () => {
    expect(errors(`${HEAD}\nDEMO-1,"Rahim\nUddin",55,4DM\nDEMO-2,Karim,2022,4DM\nDEMO-3,Salma,55,4D\n,Nila,55,4DF`)).toEqual([
      "Line 4: batch must be a number such as 55.",
      "Line 5: section must look like 4DM or DM.",
      "Line 6: student ID is missing or not valid.",
    ]);
  });

  it("refuses the same ID twice, whatever its case", () => {
    expect(errors(`${HEAD}\nDEMO-1,Rahim,55,4DM\ndemo-1,Karim,55,4DM`)).toEqual([
      "Line 3: student ID DEMO-1 is already on line 2.",
    ]);
  });

  it("refuses an unclosed quote and too many rows", () => {
    expect(errors(`${HEAD}\nDEMO-1,"Rahim,55,4DM`)).toEqual(["A quoted value is never closed."]);
    const many = Array.from({ length: MAX_DIRECTORY_ROWS + 1 }, (_, i) => `DEMO-${i},Rahim,55,4DM`).join("\n");
    expect(errors(`${HEAD}\n${many}`)).toEqual(["The file has more than 5000 students. Split it."]);
  });
});
