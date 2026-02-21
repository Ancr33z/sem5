#include <iostream>
#include <vector>
#include "Winsock2.h"
#pragma comment(lib, "WS2_32.lib")
#pragma warning(disable : 4996)
using namespace std;

string GetErrorMsgText(int code)
{
    string msgText;
    switch (code) {
    case WSAEINTR:                 msgText = "Работа функции прервана";                           break;
    case WSAEACCES:                msgText = "Разрешение отвергнуто";                             break;
    case WSAEFAULT:                msgText = "Ошибочный адрес";                                   break;
    case WSAEINVAL:                msgText = "Ошибка в аргументе ";                               break;
    case WSAEMFILE:                msgText = "Слишком много файлов открыто";                      break;
    case WSAEWOULDBLOCK:           msgText = "Ресурс временно недоступен";                        break;
    case WSAEINPROGRESS:           msgText = "Операция в процессе развития";                      break;
    case WSAEALREADY:              msgText = "Операция уже выполняется ";                         break;
    case WSAENOTSOCK:              msgText = "Сокет задан неправильно   ";                        break;
    case WSAEDESTADDRREQ:          msgText = "Требуется адрес расположения ";                     break;
    case WSAEMSGSIZE:              msgText = "Сообщение слишком длинное ";                        break;
    case WSAEPROTOTYPE:            msgText = "Неправильный тип протокола для сокета ";            break;
    case WSAENOPROTOOPT:           msgText = "Ошибка в опции протокола";                          break;
    case WSAEPROTONOSUPPORT:       msgText = "Протокол не поддерживается ";                       break;
    case WSAESOCKTNOSUPPORT:       msgText = "Тип сокета не поддерживается ";                     break;
    case WSAEOPNOTSUPP:            msgText = "Операция не поддерживается ";                       break;
    case WSAEPFNOSUPPORT:          msgText = "Тип протоколов не поддерживается ";                 break;
    case WSAEAFNOSUPPORT:          msgText = "Тип адресов не поддерживается протоколом";          break;
    case WSAEADDRINUSE:            msgText = "Адрес уже используется ";                           break;
    case WSAEADDRNOTAVAIL:         msgText = "Запрошенный адрес не может быть использован";       break;
    case WSAENETDOWN:              msgText = "Сеть отключена ";                                   break;
    case WSAENETUNREACH:           msgText = "Сеть не достижима";                                 break;
    case WSAENETRESET:             msgText = "Сеть разорвала соединение";                         break;
    case WSAECONNABORTED:          msgText = "Программный отказ связи ";                          break;
    case WSAECONNRESET:            msgText = "Связь восстановлена ";                              break;
    case WSAENOBUFS:               msgText = "Не хватает памяти для буферов";                     break;
    case WSAEISCONN:               msgText = "Сокет уже подключен";                               break;
    case WSAENOTCONN:              msgText = "Сокет не подключен";                                break;
    case WSAESHUTDOWN:             msgText = "Нельзя выполнить send: сокет завершил работу";      break;
    case WSAETIMEDOUT:             msgText = "Закончился отведенный интервал  времени";           break;
    case WSAECONNREFUSED:          msgText = "Соединение отклонено  ";                            break;
    case WSAEHOSTDOWN:             msgText = "Хост в неработоспособном состоянии";                break;
    case WSAEHOSTUNREACH:          msgText = "Нет маршрута для хоста ";                           break;
    case WSAEPROCLIM:              msgText = "Слишком много процессов ";                          break;
    case WSASYSNOTREADY:           msgText = "Сеть не доступна ";                                 break;
    case WSAVERNOTSUPPORTED:       msgText = "Данная версия недоступна ";                         break;
    case WSANOTINITIALISED:        msgText = "Не выполнена инициализация WS2_32.DLL";             break;
    case WSAEDISCON:               msgText = "Выполняется отключение";                            break;
    case WSATYPE_NOT_FOUND:        msgText = "Класс не найден ";                                  break;
    case WSAHOST_NOT_FOUND:        msgText = "Хост не найден";                                    break;
    case WSATRY_AGAIN:             msgText = "Неавторизированный хост не найден";                 break;
    case WSANO_RECOVERY:           msgText = "Неопределенная  ошибка";                            break;
    case WSANO_DATA:               msgText = "Нет записи запрошенного типа";                      break;
    case WSA_INVALID_HANDLE:       msgText = "Указанный дескриптор события  с ошибкой";           break;
    case WSA_INVALID_PARAMETER:    msgText = "Один или более параметров с ошибкой";               break;
    case WSA_IO_INCOMPLETE:        msgText = "Объект ввода-вывода не в сигнальном состоянии";     break;
    case WSA_IO_PENDING:           msgText = "Операция завершится позже  ";                       break;
    case WSA_NOT_ENOUGH_MEMORY:    msgText = "Не достаточно памяти ";                             break;
    case WSA_OPERATION_ABORTED:    msgText = "Операция отвергнута ";                              break;
    case WSASYSCALLFAILURE:        msgText = "Аварийное завершение системного вызова ";           break;
    default:                       msgText = "***ERROR***";                                       break;
    }
    return msgText;
}

string SetErrorMsgText(string msgText, int code) {
    return msgText + GetErrorMsgText(code);
}

vector<SOCKADDR_IN> FindOtherServers(char* call, short port) {
    vector<SOCKADDR_IN> otherServers;

    SOCKET searchSocket;
    if ((searchSocket = socket(AF_INET, SOCK_DGRAM, NULL)) == INVALID_SOCKET) {
        throw SetErrorMsgText("socket:", WSAGetLastError());
    }

    int timeout = 5000;
    if (setsockopt(searchSocket, SOL_SOCKET, SO_RCVTIMEO, (const char*)&timeout, sizeof(timeout)) == SOCKET_ERROR) {
        closesocket(searchSocket);
        throw SetErrorMsgText("setsockopt:", WSAGetLastError());
    }

    // Опция для широковещательной рассылки
    int optval = 1;
    if (setsockopt(searchSocket, SOL_SOCKET, SO_BROADCAST, (char*)&optval, sizeof(int)) == SOCKET_ERROR) {
        closesocket(searchSocket);
        throw SetErrorMsgText("opt: ", WSAGetLastError());
    }

    // Отправляем широковещательный запрос 
    SOCKADDR_IN broadcastAddr;
    broadcastAddr.sin_family = AF_INET;
    broadcastAddr.sin_port = htons(port);
    broadcastAddr.sin_addr.s_addr = INADDR_BROADCAST;

    cout << "Отправка широковещательного запроса для поиска серверов..." << endl;

    if (sendto(searchSocket, call, strlen(call) + 1, 0, (sockaddr*)&broadcastAddr, sizeof(broadcastAddr)) == SOCKET_ERROR) {
        closesocket(searchSocket);
        throw SetErrorMsgText("send: ", WSAGetLastError());
    }

    cout << "Ожидание ответов от других серверов..." << endl;

    // Принимаем ответы от других серверов
    char ibuf[50];

    while (true) {
        SOCKADDR_IN serverAddr;
        int serverAddrSize = sizeof(serverAddr);

        int libuf = recvfrom(searchSocket, ibuf, sizeof(ibuf), 0, (sockaddr*)&serverAddr, &serverAddrSize);

        if (libuf == SOCKET_ERROR) {
            if (WSAGetLastError() == WSAETIMEDOUT) {
                cout << "Время поиска истекло" << endl;
                break;
            }
            else {
                closesocket(searchSocket);
                throw SetErrorMsgText("recv: ", WSAGetLastError());
            }
        }

        ibuf[libuf] = '\0';

        if (strcmp(ibuf, call) == 0) {
            vector<string> localAddresses;
            char localHost[256];
            if (gethostname(localHost, sizeof(localHost)) == 0) {
                hostent* host = gethostbyname(localHost);
                if (host != NULL) {
                    for (int i = 0; host->h_addr_list[i] != 0; ++i) {
                        struct in_addr addr;
                        memcpy(&addr, host->h_addr_list[i], sizeof(struct in_addr));
                        localAddresses.push_back(inet_ntoa(addr));
                    }
                }
            }

            // Проверяем, не наш ли это собственный адрес
            string responseAddr = inet_ntoa(serverAddr.sin_addr);
            bool isOwnAddress = false;

            for (const auto& localAddr : localAddresses) {
                if (localAddr == responseAddr) {
                    isOwnAddress = true;
                    break;
                }
            }

            if (!isOwnAddress) {
                bool alreadyExists = false;
                for (const auto& existingServer : otherServers) {
                    if (existingServer.sin_addr.s_addr == serverAddr.sin_addr.s_addr) {
                        alreadyExists = true;
                        break;
                    }
                }

                if (!alreadyExists) {
                    otherServers.push_back(serverAddr);
                    cout << "Найден сервер: " << inet_ntoa(serverAddr.sin_addr)
                        << ":" << ntohs(serverAddr.sin_port) << endl;
                }
            }
            else {
                cout << "Игнорируем собственный адрес: " << responseAddr << endl;
            }
        }
        else {
            cout << "Получен ответ с неправильным позывным: " << ibuf << endl;
        }
    }

    closesocket(searchSocket);
    return otherServers;
}

bool GetRequestFromClient(
    char* name, //[in] позывной сервера  
    short port, //[in] номер просушиваемого порта 
    struct sockaddr* from, //[out] указатель на SOCKADDR_IN
    int* flen  //[out] указатель на размер from 
) {
    SOCKET sS;
    if ((sS = socket(AF_INET, SOCK_DGRAM, NULL)) == INVALID_SOCKET)
        throw SetErrorMsgText("socket:", WSAGetLastError());

    // Установка таймаута
    int timeout = 30000; // 30 секунд
    if (setsockopt(sS, SOL_SOCKET, SO_RCVTIMEO, (const char*)&timeout, sizeof(timeout)) == SOCKET_ERROR)
        throw SetErrorMsgText("setsockopt:", WSAGetLastError());

    SOCKADDR_IN serv;
    serv.sin_family = AF_INET;
    serv.sin_port = htons(port);
    serv.sin_addr.s_addr = INADDR_ANY;

    if (bind(sS, (LPSOCKADDR)&serv, sizeof(serv)) == SOCKET_ERROR) {
        closesocket(sS);
        throw SetErrorMsgText("bind: ", WSAGetLastError());
    }

    cout << "Сервер ожидает запрос на порту " << port << "..." << endl;

    char ibuf[50];
    SOCKADDR_IN clientAddr;
    int clientAddrSize = sizeof(clientAddr);

    while (true) {
        int libuf = recvfrom(sS, ibuf, sizeof(ibuf), 0, (sockaddr*)&clientAddr, &clientAddrSize);

        if (libuf == SOCKET_ERROR) {
            int error = WSAGetLastError();
            closesocket(sS);
            if (error == WSAETIMEDOUT) {
                cout << "Таймаут ожидания запроса" << endl;
                return false;
            }
            else {
                throw SetErrorMsgText("recv: ", error);
            }
        }

        ibuf[libuf] = '\0';
        cout << "Получен запрос: '" << ibuf << "' от " << inet_ntoa(clientAddr.sin_addr) << endl;

        if (strcmp(ibuf, name) == 0) {
            memcpy(from, &clientAddr, sizeof(clientAddr));
            *flen = sizeof(clientAddr);
            closesocket(sS);
            cout << "Правильный позывной!" << endl;
            return true;
        }
        else {
            cout << "Неправильный позывной. Продолжаю ожидание..." << endl;
        }
    }
}

bool PutAnswerToClient(char* name, struct sockaddr* to, int* lto) {
    SOCKET sS;
    if ((sS = socket(AF_INET, SOCK_DGRAM, NULL)) == INVALID_SOCKET)
        throw SetErrorMsgText("socket:", WSAGetLastError());

    int libuf = sendto(sS, name, strlen(name) + 1, 0, to, *lto);
    bool result = (libuf != SOCKET_ERROR);

    if (result) {
        SOCKADDR_IN* clientAddr = (SOCKADDR_IN*)to;
        cout << "Отправлен ответ клиенту: " << inet_ntoa(clientAddr->sin_addr) << endl;
    }
    else {
        throw SetErrorMsgText("send: ", WSAGetLastError());
    }

    closesocket(sS);
    return result;
}

int main() {
    setlocale(LC_ALL, "Russian");

    try {
        WSADATA wsaData;
        if (WSAStartup(MAKEWORD(2, 0), &wsaData) != 0)
            throw SetErrorMsgText("Startup: ", WSAGetLastError());

        char name[20] = "SERVER1";
        short port = 2000;

        cout << "=== ЗАПУСК СЕРВЕРА ===" << endl;
        cout << "Позывной: " << name << ", порт: " << port << endl << endl;

        cout << "ПРОВЕРКА СЕТИ НА НАЛИЧИЕ ДРУГИХ СЕРВЕРОВ..." << endl;
        vector<SOCKADDR_IN> otherServers = FindOtherServers(name, port);

        cout << endl << "=== РЕЗУЛЬТАТЫ ПРОВЕРКИ ===" << endl;
        if (otherServers.empty()) {
            cout << "Других серверов с позывным '" << name << "' не обнаружено." << endl;
            cout << "Этот сервер является единственным в сети." << endl;
        }
        else {
            cout << "  ВНИМАНИЕ: Обнаружены другие серверы с таким же позывным!" << endl;
            cout << "Количество найденных серверов: " << otherServers.size() << endl;
            cout << "Список IP-адресов других серверов:" << endl;

            for (size_t i = 0; i < otherServers.size(); ++i) {
                cout << "  " << (i + 1) << ". " << inet_ntoa(otherServers[i].sin_addr)
                    << ":" << ntohs(otherServers[i].sin_port) << endl;
            }

            cout << endl << "  РЕКОМЕНДАЦИЯ: Измените позывной сервера во избежание конфликтов." << endl;
        }

        cout << endl << "=== НАЧАЛО РАБОТЫ СЕРВЕРА ===" << endl;

        while (true) {
            SOCKADDR_IN clientAddr;
            int clientAddrSize = sizeof(clientAddr);

            cout << endl << "--- Ожидание запроса от клиента ---" << endl;
            if (GetRequestFromClient(name, port, (sockaddr*)&clientAddr, &clientAddrSize)) {
                cout << "Клиент аутентифицирован! Отправка ответа..." << endl;
                if (PutAnswerToClient(name, (sockaddr*)&clientAddr, &clientAddrSize)) {
                    cout << "Ответ успешно отправлен!" << endl;
                }
            }
            else {
                cout << "Запрос не получен (таймаут или ошибка)" << endl;
            }
        }

        if (WSACleanup() == SOCKET_ERROR)
            throw SetErrorMsgText("Cleanup: ", WSAGetLastError());
    }
    catch (string errorMsgText) {
        cout << endl << "ОШИБКА: " << errorMsgText << endl;
    }

    return 0;
}