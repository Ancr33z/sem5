#include <iostream>
#include <string>
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>

#pragma comment(lib, "ws2_32.lib")

std::string toUtf8(const std::string& str) {
    int size_needed = MultiByteToWideChar(CP_ACP, 0, str.c_str(), -1, NULL, 0);
    wchar_t* wstr = new wchar_t[size_needed];
    MultiByteToWideChar(CP_ACP, 0, str.c_str(), -1, wstr, size_needed);

    size_needed = WideCharToMultiByte(CP_UTF8, 0, wstr, -1, NULL, 0, NULL, NULL);
    char* utf8str = new char[size_needed];
    WideCharToMultiByte(CP_UTF8, 0, wstr, -1, utf8str, size_needed, NULL, NULL);

    std::string result(utf8str);
    delete[] wstr;
    delete[] utf8str;
    return result;
}

std::string fromUtf8(const char* utf8str, int length) {
    int size_needed = MultiByteToWideChar(CP_UTF8, 0, utf8str, length, NULL, 0);
    wchar_t* wstr = new wchar_t[size_needed + 1];
    MultiByteToWideChar(CP_UTF8, 0, utf8str, length, wstr, size_needed);
    wstr[size_needed] = L'\0';

    size_needed = WideCharToMultiByte(CP_ACP, 0, wstr, -1, NULL, 0, NULL, NULL);
    char* ansiStr = new char[size_needed];
    WideCharToMultiByte(CP_ACP, 0, wstr, -1, ansiStr, size_needed, NULL, NULL);

    std::string result(ansiStr);
    delete[] wstr;
    delete[] ansiStr;
    return result;
}

int main() {
    setlocale(LC_ALL, "RUS");
    WSADATA wsaData;
    if (WSAStartup(MAKEWORD(2, 2), &wsaData) != 0) {
        std::cerr << "WSAStartup failed" << std::endl;
        return 1;
    }

    SOCKET clientSocket = socket(AF_INET, SOCK_DGRAM, 0);
    if (clientSocket == INVALID_SOCKET) {
        std::cerr << "Socket creation failed" << std::endl;
        WSACleanup();
        return 1;
    }

    sockaddr_in serverAddr;
    serverAddr.sin_family = AF_INET;
    serverAddr.sin_port = htons(3000);
    inet_pton(AF_INET, "127.0.0.1", &serverAddr.sin_addr);

    std::string message = "Client: сообщение 01";
    std::string utf8Message = toUtf8(message);
    sendto(clientSocket, utf8Message.c_str(), utf8Message.length(), 0,
        (sockaddr*)&serverAddr, sizeof(serverAddr));
    std::cout << "Client: Сообщение отправлено серверу" << std::endl;

    char buffer[1024];
    sockaddr_in fromAddr;
    int fromAddrLen = sizeof(fromAddr);

    int bytesReceived = recvfrom(clientSocket, buffer, sizeof(buffer) - 1, 0,
        (sockaddr*)&fromAddr, &fromAddrLen);
    if (bytesReceived > 0) {
        buffer[bytesReceived] = '\0';
        char serverIP[INET_ADDRSTRLEN];
        inet_ntop(AF_INET, &fromAddr.sin_addr, serverIP, INET_ADDRSTRLEN);

        std::string receivedMessage = fromUtf8(buffer, bytesReceived);
        std::cout << "Client: от сервера получено " << receivedMessage << std::endl;
        std::cout << "Client: получено " << bytesReceived << " байтов от "
            << serverIP << ":" << ntohs(fromAddr.sin_port) << std::endl << std::endl;
    }

    closesocket(clientSocket);
    WSACleanup();
    return 0;
}

