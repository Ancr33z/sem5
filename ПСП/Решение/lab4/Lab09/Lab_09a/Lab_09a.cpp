#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>   // SHGetFileInfoA
#include <shlwapi.h>    // PathFindFileNameA
#include <iostream>
#include <string>
#include <vector>
#include <cctype>

#pragma comment(lib, "Shell32.lib")
#pragma comment(lib, "Shlwapi.lib")

static void PrintWinError(const char* where, DWORD err)
{
    char* msg = nullptr;
    DWORD flags = FORMAT_MESSAGE_ALLOCATE_BUFFER | FORMAT_MESSAGE_FROM_SYSTEM | FORMAT_MESSAGE_IGNORE_INSERTS;
    DWORD lang = MAKELANGID(LANG_NEUTRAL, SUBLANG_DEFAULT);

    FormatMessageA(flags, nullptr, err, lang, (LPSTR)&msg, 0, nullptr);
    if (msg)
    {
        std::cerr << "[ERROR] " << where << " (code " << err << "): " << msg;
        LocalFree(msg);
    }
    else
    {
        std::cerr << "[ERROR] " << where << " (code " << err << ")\n";
    }
}

static std::string FormatFileTimeLocalA(const FILETIME& ftUtc)
{
    FILETIME ftLocal{};
    SYSTEMTIME st{};
    if (!FileTimeToLocalFileTime(&ftUtc, &ftLocal)) return "<ошибка>";
    if (!FileTimeToSystemTime(&ftLocal, &st)) return "<ошибка>";

    char dateBuf[64]{};
    char timeBuf[64]{};

    if (!GetDateFormatA(LOCALE_USER_DEFAULT, 0, &st, "yyyy-MM-dd", dateBuf, (int)sizeof(dateBuf)))
        return "<ошибка>";
    if (!GetTimeFormatA(LOCALE_USER_DEFAULT, 0, &st, "HH':'mm':'ss", timeBuf, (int)sizeof(timeBuf)))
        return "<ошибка>";

    return std::string(dateBuf) + " " + timeBuf;
}

static std::string GetShellTypeNameA(const char* path)
{
    SHFILEINFOA sfi{};
    // Для реального существующего файла можно без SHGFI_USEFILEATTRIBUTES
    if (SHGetFileInfoA(path, 0, &sfi, sizeof(sfi), SHGFI_TYPENAME))
    {
        if (sfi.szTypeName[0] != '\0')
            return sfi.szTypeName;
    }
    return "<не удалось определить>";
}

static std::string DetectBinaryTypeBySignature(const BYTE* d, size_t n)
{
    auto starts_with = [&](const char* s) -> bool {
        size_t len = strlen(s);
        return n >= len && memcmp(d, s, len) == 0;
        };

    if (n >= 2 && d[0] == 'M' && d[1] == 'Z') return "PE/Windows EXE/DLL (MZ)";
    if (starts_with("%PDF-")) return "PDF документ";
    if (n >= 4 && d[0] == 0x50 && d[1] == 0x4B && (d[2] == 0x03 || d[2] == 0x05 || d[2] == 0x07) && (d[3] == 0x04 || d[3] == 0x06 || d[3] == 0x08))
        return "ZIP архив / Office OpenXML";
    if (n >= 8 && memcmp(d, "\x89PNG\r\n\x1a\n", 8) == 0) return "PNG изображение";
    if (n >= 3 && d[0] == 0xFF && d[1] == 0xD8 && d[2] == 0xFF) return "JPEG изображение";
    if (n >= 6 && (memcmp(d, "GIF87a", 6) == 0 || memcmp(d, "GIF89a", 6) == 0)) return "GIF изображение";
    if (n >= 2 && d[0] == 'B' && d[1] == 'M') return "BMP изображение";
    if (n >= 12 && memcmp(d, "RIFF", 4) == 0 && memcmp(d + 8, "WAVE", 4) == 0) return "WAV (RIFF) аудио";
    if (n >= 3 && memcmp(d, "ID3", 3) == 0) return "MP3 (ID3) аудио";
    if (n >= 2 && d[0] == 0x1F && d[1] == 0x8B) return "GZIP архив";
    if (n >= 6 && memcmp(d, "Rar!\x1A\x07", 6) == 0) return "RAR архив";
    if (n >= 6 && memcmp(d, "7z\xBC\xAF\x27\x1C", 6) == 0) return "7z архив";
    if (n >= 16 && memcmp(d, "SQLite format 3\0", 16) == 0) return "SQLite база данных";

    return "неизвестный бинарный формат";
}

enum class TextEncoding
{
    UTF8,
    UTF16LE,
    UTF16BE,
    ANSI
};

static bool IsValidUtf8(const BYTE* s, size_t len)
{
    size_t i = 0;
    while (i < len)
    {
        BYTE c = s[i];
        if (c <= 0x7F) { i++; continue; }

        size_t need = 0;
        if ((c & 0xE0) == 0xC0) need = 1;
        else if ((c & 0xF0) == 0xE0) need = 2;
        else if ((c & 0xF8) == 0xF0) need = 3;
        else return false;

        if (i + need >= len) return false;
        for (size_t k = 1; k <= need; k++)
            if ((s[i + k] & 0xC0) != 0x80) return false;

        i += (need + 1);
    }
    return true;
}

static bool ProbeTextOrBinary(HANDLE hFile, TextEncoding& enc, std::string& binaryTypeOut)
{
    LARGE_INTEGER zero{};
    SetFilePointerEx(hFile, zero, nullptr, FILE_BEGIN);

    const DWORD kProbe = 64 * 1024;
    std::vector<BYTE> buf(kProbe);
    DWORD read = 0;

    if (!ReadFile(hFile, buf.data(), (DWORD)buf.size(), &read, nullptr))
        return false;

    buf.resize(read);

    // Пустой файл считаем текстовым ANSI
    if (buf.empty())
    {
        enc = TextEncoding::ANSI;
        binaryTypeOut.clear();
        return true;
    }

    // BOM детект
    if (buf.size() >= 3 && buf[0] == 0xEF && buf[1] == 0xBB && buf[2] == 0xBF)
    {
        enc = TextEncoding::UTF8;
        binaryTypeOut.clear();
        return true;
    }
    if (buf.size() >= 2 && buf[0] == 0xFF && buf[1] == 0xFE)
    {
        enc = TextEncoding::UTF16LE;
        binaryTypeOut.clear();
        return true;
    }
    if (buf.size() >= 2 && buf[0] == 0xFE && buf[1] == 0xFF)
    {
        enc = TextEncoding::UTF16BE;
        binaryTypeOut.clear();
        return true;
    }

    // Если есть NUL — почти наверняка бинарный (кроме UTF-16 без BOM, но это редкость)
    bool hasNul = false;
    for (BYTE b : buf) { if (b == 0x00) { hasNul = true; break; } }
    if (hasNul)
    {
        binaryTypeOut = DetectBinaryTypeBySignature(buf.data(), buf.size());
        return true; // probe ok, но файл бинарный
    }

    // Похоже ли на UTF-8 (валидная последовательность)
    if (IsValidUtf8(buf.data(), buf.size()))
    {
        enc = TextEncoding::UTF8;
        binaryTypeOut.clear();
        return true;
    }

    // Эвристика "печатные символы"
    size_t printable = 0;
    for (BYTE b : buf)
    {
        if (b == '\t' || b == '\n' || b == '\r') { printable++; continue; }
        if (b >= 0x20 && b <= 0x7E) { printable++; continue; }
    }

    double ratio = (buf.size() == 0) ? 1.0 : (double)printable / (double)buf.size();
    if (ratio >= 0.90)
    {
        enc = TextEncoding::ANSI;
        binaryTypeOut.clear();
    }
    else
    {
        binaryTypeOut = DetectBinaryTypeBySignature(buf.data(), buf.size());
    }
    return true;
}

static void WriteWideToConsole(const std::wstring& w)
{
    HANDLE hOut = GetStdHandle(STD_OUTPUT_HANDLE);
    if (hOut == INVALID_HANDLE_VALUE) return;

    DWORD written = 0;
    WriteConsoleW(hOut, w.c_str(), (DWORD)w.size(), &written, nullptr);
}

static std::wstring BytesToWide(const char* data, int bytes, UINT codepage)
{
    if (bytes <= 0) return L"";
    int wlen = MultiByteToWideChar(codepage, 0, data, bytes, nullptr, 0);
    if (wlen <= 0) return L"";

    std::wstring w((size_t)wlen, L'\0');
    MultiByteToWideChar(codepage, 0, data, bytes, &w[0], wlen);
    return w;
}

void PrintInfo(LPSTR FileName)
{
    if (!FileName || FileName[0] == '\0')
    {
        std::cerr << "PrintInfo: неверный аргумент FileName\n";
        return;
    }

    DWORD attrs = GetFileAttributesA(FileName);
    if (attrs == INVALID_FILE_ATTRIBUTES)
    {
        PrintWinError("GetFileAttributesA", GetLastError());
        return;
    }

    std::cout << "===== PrintInfo =====\n";
    std::cout << "Имя файла: " << PathFindFileNameA(FileName) << "\n";
    std::cout << "Путь: " << FileName << "\n";

    bool isDir = (attrs & FILE_ATTRIBUTE_DIRECTORY) != 0;
    if (isDir)
    {
        std::cout << "Тип объекта: каталог\n";
        std::cout << "Тип файла (Shell): " << GetShellTypeNameA(FileName) << "\n";
        return;
    }

    HANDLE hFile = CreateFileA(
        FileName,
        GENERIC_READ,
        FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
        nullptr,
        OPEN_EXISTING,
        FILE_ATTRIBUTE_NORMAL,
        nullptr
    );

    if (hFile == INVALID_HANDLE_VALUE)
    {
        PrintWinError("CreateFileA", GetLastError());
        return;
    }

    LARGE_INTEGER size{};
    if (!GetFileSizeEx(hFile, &size))
    {
        PrintWinError("GetFileSizeEx", GetLastError());
        CloseHandle(hFile);
        return;
    }

    double bytes = (double)size.QuadPart;
    double kib = bytes / 1024.0;
    double mib = kib / 1024.0;

    std::cout << "Размер: " << (unsigned long long)size.QuadPart
        << " Б (" << kib << " КиБ, " << mib << " МиБ)\n";

    std::cout << "Тип файла (Shell): " << GetShellTypeNameA(FileName) << "\n";

    FILETIME ftCreate{}, ftAccess{}, ftWrite{};
    if (!GetFileTime(hFile, &ftCreate, &ftAccess, &ftWrite))
    {
        PrintWinError("GetFileTime", GetLastError());
        CloseHandle(hFile);
        return;
    }

    std::cout << "Время создания: " << FormatFileTimeLocalA(ftCreate) << "\n";
    std::cout << "Время последнего доступа: " << FormatFileTimeLocalA(ftAccess) << "\n";
    std::cout << "Время последнего изменения: " << FormatFileTimeLocalA(ftWrite) << "\n";

    TextEncoding enc = TextEncoding::ANSI;
    std::string binType;
    if (!ProbeTextOrBinary(hFile, enc, binType))
    {
        PrintWinError("ReadFile (probe)", GetLastError());
        CloseHandle(hFile);
        return;
    }

    if (binType.empty())
    {
        std::cout << "Бинарный ли файл: Нет (текстовый, кодировка ";
        switch (enc)
        {
        case TextEncoding::UTF8: std::cout << "UTF-8"; break;
        case TextEncoding::UTF16LE: std::cout << "UTF-16LE"; break;
        case TextEncoding::UTF16BE: std::cout << "UTF-16BE"; break;
        case TextEncoding::ANSI: std::cout << "ANSI"; break;
        }
        std::cout << ")\n";
    }
    else
    {
        std::cout << "Бинарный ли файл: Да\n";
        std::cout << "Тип бинарного файла: " << binType << "\n";
    }

    CloseHandle(hFile);
}

void PrintText(LPSTR FileName)
{
    if (!FileName || FileName[0] == '\0')
    {
        std::cerr << "PrintText: неверный аргумент FileName\n";
        return;
    }

    DWORD attrs = GetFileAttributesA(FileName);
    if (attrs == INVALID_FILE_ATTRIBUTES)
    {
        PrintWinError("GetFileAttributesA", GetLastError());
        return;
    }
    if (attrs & FILE_ATTRIBUTE_DIRECTORY)
    {
        std::cout << "PrintText: это каталог, а не файл.\n";
        return;
    }

    HANDLE hFile = CreateFileA(
        FileName,
        GENERIC_READ,
        FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
        nullptr,
        OPEN_EXISTING,
        FILE_ATTRIBUTE_NORMAL,
        nullptr
    );

    if (hFile == INVALID_HANDLE_VALUE)
    {
        PrintWinError("CreateFileA", GetLastError());
        return;
    }

    TextEncoding enc = TextEncoding::ANSI;
    std::string binType;
    if (!ProbeTextOrBinary(hFile, enc, binType))
    {
        PrintWinError("ReadFile (probe)", GetLastError());
        CloseHandle(hFile);
        return;
    }

    if (!binType.empty())
    {
        std::cout << "===== PrintText =====\n";
        std::cout << "Файл не является текстовым (бинарный: " << binType << ").\n";
        CloseHandle(hFile);
        return;
    }

    // Возврат в начало для нормального чтения
    LARGE_INTEGER zero{};
    SetFilePointerEx(hFile, zero, nullptr, FILE_BEGIN);

    std::cout << "===== PrintText =====\n";

    const DWORD kChunk = 64 * 1024;
    std::vector<BYTE> buf(kChunk);
    DWORD read = 0;
    bool firstChunk = true;

    std::vector<BYTE> carry;

    while (ReadFile(hFile, buf.data(), (DWORD)buf.size(), &read, nullptr) && read > 0)
    {
        std::vector<BYTE> data;
        data.reserve(carry.size() + read);
        data.insert(data.end(), carry.begin(), carry.end());
        data.insert(data.end(), buf.begin(), buf.begin() + read);
        carry.clear();

        if (enc == TextEncoding::UTF16LE || enc == TextEncoding::UTF16BE)
        {
            // Удаляем BOM если он есть в начале
            if (firstChunk && data.size() >= 2)
            {
                if (enc == TextEncoding::UTF16LE && data[0] == 0xFF && data[1] == 0xFE)
                    data.erase(data.begin(), data.begin() + 2);
                if (enc == TextEncoding::UTF16BE && data[0] == 0xFE && data[1] == 0xFF)
                    data.erase(data.begin(), data.begin() + 2);
            }

            // Чтобы были чётные байты
            if (data.size() % 2 == 1)
            {
                carry.push_back(data.back());
                data.pop_back();
            }

            size_t wchars = data.size() / 2;
            std::wstring w;
            w.resize(wchars);

            if (enc == TextEncoding::UTF16LE)
            {
                memcpy(&w[0], data.data(), data.size());
            }
            else
            {
                // UTF-16BE -> swap bytes
                for (size_t i = 0; i < wchars; i++)
                {
                    BYTE hi = data[i * 2];
                    BYTE lo = data[i * 2 + 1];
                    w[i] = (wchar_t)((lo << 8) | hi);
                }
            }

            WriteWideToConsole(w);
        }
        else
        {
            // UTF-8 или ANSI
            UINT cp = (enc == TextEncoding::UTF8) ? CP_UTF8 : CP_ACP;

            // Удаляем UTF-8 BOM при необходимости
            if (firstChunk && enc == TextEncoding::UTF8 && data.size() >= 3 &&
                data[0] == 0xEF && data[1] == 0xBB && data[2] == 0xBF)
            {
                data.erase(data.begin(), data.begin() + 3);
            }

            // Для UTF-8 аккуратно обрабатываем обрезанные мультибайтные последовательности
            if (enc == TextEncoding::UTF8)
            {
                // пробуем конвертацию, если не выходит — откусываем хвост в carry
                size_t cut = 0;
                for (;;)
                {
                    int bytes = (int)(data.size() - cut);
                    if (bytes <= 0) break;

                    std::wstring w = BytesToWide((const char*)data.data(), bytes, cp);
                    if (!w.empty() || bytes == 0)
                    {
                        WriteWideToConsole(w);
                        // остаток отправляем в carry (если cut>0)
                        for (size_t i = data.size() - cut; i < data.size(); i++)
                            carry.push_back(data[i]);
                        break;
                    }

                    // если BytesToWide вернула пусто из-за ошибки — попробуем отложить 1..4 байта
                    cut++;
                    if (cut > 4)
                    {
                        // считаем это мусором: выводим как ANSI, чтобы не зависнуть
                        std::wstring wa = BytesToWide((const char*)data.data(), (int)data.size(), CP_ACP);
                        WriteWideToConsole(wa);
                        break;
                    }
                }
            }
            else
            {
                std::wstring w = BytesToWide((const char*)data.data(), (int)data.size(), cp);
                WriteWideToConsole(w);
            }
        }

        firstChunk = false;
    }

    if (!carry.empty())
    {
        // если остались байты в конце — просто игнорируем (обычно это обрезанный UTF-8/UTF-16)
    }

    CloseHandle(hFile);
    WriteWideToConsole(L"\n");
}

int main(int argc, char* argv[])
{
    setlocale(LC_ALL, "rus");
    if (argc < 2)
    {
        std::cerr << "Usage: Lab-09a.exe <path-to-file>\n";
        return 1;
    }

    PrintInfo((LPSTR)argv[1]);
    PrintText((LPSTR)argv[1]);
    return 0;
}
